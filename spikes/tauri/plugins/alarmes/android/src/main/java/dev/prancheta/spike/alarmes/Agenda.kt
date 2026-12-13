package dev.prancheta.spike.alarmes

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject

/**
 * Fonte única dos alarmes do spike (SharedPreferences). No app de verdade, a fonte é o banco
 * e o agendamento é recalculado a partir dele (invariante 8).
 *
 * Nunca registrar o título em log (invariante 4): só o id.
 */
object Agenda {
    const val TAG = "PranchetaAlarmes"
    private const val PREFS = "prancheta_alarmes"
    private const val CHAVE = "lista"
    const val EXTRA_ID = "id"

    data class Alarme(
        val id: String,
        val quando: Long,
        val titulo: String,
        var estado: String = "agendado", // agendado | disparado | cancelado | perdido
        var disparadoEm: Long? = null,
        var agendadoEm: Long = System.currentTimeMillis(),
    ) {
        fun toJson(): JSONObject = JSONObject()
            .put("id", id)
            .put("quando", quando)
            .put("titulo", titulo)
            .put("estado", estado)
            .put("disparadoEm", disparadoEm ?: JSONObject.NULL)
            .put("agendadoEm", agendadoEm)

        companion object {
            fun fromJson(o: JSONObject) = Alarme(
                id = o.getString("id"),
                quando = o.getLong("quando"),
                titulo = o.optString("titulo"),
                estado = o.optString("estado", "agendado"),
                disparadoEm = if (o.isNull("disparadoEm")) null else o.getLong("disparadoEm"),
                agendadoEm = o.optLong("agendadoEm", 0L),
            )
        }
    }

    fun ler(ctx: Context): MutableList<Alarme> {
        val bruto = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CHAVE, "[]")
        val arr = JSONArray(bruto)
        return MutableList(arr.length()) { Alarme.fromJson(arr.getJSONObject(it)) }
    }

    private fun gravar(ctx: Context, lista: List<Alarme>) {
        val arr = JSONArray()
        lista.forEach { arr.put(it.toJson()) }
        // commit() e não apply(): o receiver pode morrer logo depois de gravar.
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(CHAVE, arr.toString()).commit()
    }

    fun podeAgendarExato(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        return (ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()
    }

    /** Idempotente: agendar o mesmo id de novo substitui o anterior. */
    fun agendar(ctx: Context, alarme: Alarme) {
        val lista = ler(ctx).filterNot { it.id == alarme.id }.toMutableList()
        lista.add(alarme)
        gravar(ctx, lista)
        registrarNoSistema(ctx, alarme)
    }

    fun cancelar(ctx: Context, id: String) {
        val lista = ler(ctx)
        lista.find { it.id == id }?.estado = "cancelado"
        gravar(ctx, lista)
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.cancel(intentDisparo(ctx, id))
        Log.i(TAG, "cancelado id=$id")
    }

    fun marcarDisparado(ctx: Context, id: String, agora: Long): Alarme? {
        val lista = ler(ctx)
        val alarme = lista.find { it.id == id } ?: return null
        alarme.estado = "disparado"
        alarme.disparadoEm = agora
        gravar(ctx, lista)
        return alarme
    }

    /**
     * Reconstrói o agendamento no sistema a partir da lista (boot, atualização do app).
     * Os que venceram com o aparelho desligado viram "perdido" e não disparam em cascata (invariante 6).
     */
    fun reagendarTudo(ctx: Context, motivo: String) {
        val agora = System.currentTimeMillis()
        val lista = ler(ctx)
        var reagendados = 0
        var perdidos = 0
        for (a in lista.filter { it.estado == "agendado" }) {
            if (a.quando <= agora) {
                a.estado = "perdido"
                perdidos++
            } else {
                registrarNoSistema(ctx, a)
                reagendados++
            }
        }
        gravar(ctx, lista)
        Log.i(TAG, "reagendarTudo motivo=$motivo reagendados=$reagendados perdidos=$perdidos")
    }

    private fun registrarNoSistema(ctx: Context, alarme: Alarme) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (!podeAgendarExato(ctx)) {
            Log.w(TAG, "sem permissão de alarme exato; id=${alarme.id} não agendado")
            throw SecurityException("Sem permissão de alarme exato")
        }
        val info = AlarmManager.AlarmClockInfo(alarme.quando, intentAbrirApp(ctx))
        am.setAlarmClock(info, intentDisparo(ctx, alarme.id))
        Log.i(TAG, "agendado id=${alarme.id} quando=${alarme.quando}")
    }

    private fun intentDisparo(ctx: Context, id: String): PendingIntent {
        val intent = Intent(ctx, AlarmeReceiver::class.java)
            .setData(Uri.parse("prancheta-spike://alarme/$id")) // torna o PendingIntent único por id
            .putExtra(EXTRA_ID, id)
        return PendingIntent.getBroadcast(
            ctx, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    fun intentAbrirApp(ctx: Context): PendingIntent {
        val abrir = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
            ?: Intent().setPackage(ctx.packageName)
        return PendingIntent.getActivity(
            ctx, 0, abrir,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
