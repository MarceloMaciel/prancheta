package dev.prancheta.spike.alarmes

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import org.json.JSONObject

@InvokeArg
class AgendarArgs {
    lateinit var id: String
    var quando: Long = 0
    var titulo: String = ""
}

@InvokeArg
class CancelarArgs {
    lateinit var id: String
}

@TauriPlugin(
    permissions = [
        Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notificacoes"),
    ]
)
class AlarmesPlugin(private val activity: Activity) : Plugin(activity) {
    private val ctx: Context get() = activity.applicationContext

    @Command
    fun agendar(invoke: Invoke) {
        val args = invoke.parseArgs(AgendarArgs::class.java)
        try {
            Agenda.agendar(ctx, Agenda.Alarme(args.id, args.quando, args.titulo))
            invoke.resolve()
        } catch (e: SecurityException) {
            invoke.reject("Sem permissão de alarme exato. Abra o ajuste de alarmes.")
        }
    }

    @Command
    fun cancelar(invoke: Invoke) {
        val args = invoke.parseArgs(CancelarArgs::class.java)
        Agenda.cancelar(ctx, args.id)
        invoke.resolve()
    }

    @Command
    fun listar(invoke: Invoke) {
        val arr = JSArray()
        Agenda.ler(ctx).sortedByDescending { it.quando }.forEach { arr.put(JSONObject(it.toJson().toString())) }
        val ret = JSObject()
        ret.put("alarmes", arr)
        invoke.resolve(ret)
    }

    @Command
    fun diagnostico(invoke: Invoke) {
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        val ret = JSObject()
        ret.put("fabricante", Build.MANUFACTURER)
        ret.put("modelo", Build.MODEL)
        ret.put("api", Build.VERSION.SDK_INT)
        ret.put("notificacoes", NotificationManagerCompat.from(ctx).areNotificationsEnabled())
        ret.put("alarmesExatos", Agenda.podeAgendarExato(ctx))
        ret.put("ignoraOtimizacaoBateria", pm.isIgnoringBatteryOptimizations(ctx.packageName))

        // Por que um lembrete pode tocar sem som: volume, modo da campainha e Não perturbe.
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val volume = { stream: Int ->
            JSObject().apply {
                put("atual", am.getStreamVolume(stream))
                put("max", am.getStreamMaxVolume(stream))
            }
        }
        ret.put("volumeNotificacao", volume(AudioManager.STREAM_NOTIFICATION))
        ret.put(
            "modoCampainha",
            when (am.ringerMode) {
                AudioManager.RINGER_MODE_SILENT -> "silencioso"
                AudioManager.RINGER_MODE_VIBRATE -> "vibrar"
                else -> "normal"
            },
        )
        val nm = ctx.getSystemService(NotificationManager::class.java)
        ret.put("naoPerturbe", nm.currentInterruptionFilter > NotificationManager.INTERRUPTION_FILTER_ALL)
        invoke.resolve(ret)
    }

    @Command
    fun abrirAjusteBateria(invoke: Invoke) {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
            .setData(Uri.parse("package:${ctx.packageName}"))
        activity.startActivity(intent)
        invoke.resolve()
    }

    @Command
    fun abrirAjusteAlarmes(invoke: Invoke) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
                .setData(Uri.parse("package:${ctx.packageName}"))
            activity.startActivity(intent)
        }
        invoke.resolve()
    }
}
