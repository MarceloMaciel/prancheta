package dev.prancheta.spike.alarmes

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AlarmeReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val agora = System.currentTimeMillis()
        val id = intent.getStringExtra(Agenda.EXTRA_ID) ?: return
        val alarme = Agenda.marcarDisparado(ctx, id, agora)
        if (alarme == null) {
            Log.w(Agenda.TAG, "disparo de id=$id desconhecido")
            return
        }
        val atrasoS = (agora - alarme.quando) / 1000
        Log.i(Agenda.TAG, "disparado id=$id atrasoS=$atrasoS")
        notificar(ctx, alarme, agora)
    }

    private fun notificar(ctx: Context, alarme: Agenda.Alarme, agora: Long) {
        criarCanal(ctx)
        val hora = SimpleDateFormat("HH:mm:ss", Locale.forLanguageTag("pt-BR"))
        val texto = "Previsto ${hora.format(Date(alarme.quando))} · tocou ${hora.format(Date(agora))}"
        val notificacao = NotificationCompat.Builder(ctx, CANAL)
            .setSmallIcon(ctx.applicationInfo.icon)
            .setContentTitle(alarme.titulo)
            .setContentText(texto)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(Agenda.intentAbrirApp(ctx))
            .setAutoCancel(true)
            .build()
        val nm = NotificationManagerCompat.from(ctx)
        if (!nm.areNotificationsEnabled()) {
            Log.w(Agenda.TAG, "notificações desligadas; id=${alarme.id} disparou sem aviso visível")
            return
        }
        try {
            nm.notify(alarme.id.hashCode(), notificacao)
        } catch (e: SecurityException) {
            Log.w(Agenda.TAG, "sem POST_NOTIFICATIONS; id=${alarme.id}")
        }
    }

    /** Notificação comum: segue o volume de notificações e o modo silencioso (decisão de 2026-12-13). */
    private fun criarCanal(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val canal = NotificationChannel(CANAL, "Lembretes", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Lembretes com horário"
        }
        ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(canal)
    }

    companion object {
        const val CANAL = "lembretes"
    }
}
