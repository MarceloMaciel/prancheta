package dev.prancheta.spike.alarmes

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** O sistema esquece os alarmes ao reiniciar; reagendamos a partir da lista. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED -> Agenda.reagendarTudo(ctx, "boot")
            Intent.ACTION_MY_PACKAGE_REPLACED -> Agenda.reagendarTudo(ctx, "atualizacao")
        }
    }
}
