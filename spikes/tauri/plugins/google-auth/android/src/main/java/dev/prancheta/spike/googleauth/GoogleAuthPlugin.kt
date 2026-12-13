package dev.prancheta.spike.googleauth

import android.app.Activity
import android.os.SystemClock
import android.util.Log
import androidx.activity.result.ActivityResult
import androidx.activity.result.IntentSenderRequest
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import java.util.concurrent.Executors

/**
 * Authorization API do Google Play Services: o Play Services guarda a autorização do usuário e
 * devolve um access token de curta duração a cada pedido (silencioso depois do primeiro consentimento).
 * Não há refresh token do nosso lado, e o token não sai do código nativo.
 */
@TauriPlugin
class GoogleAuthPlugin(private val activity: Activity) : Plugin(activity) {
    private val fundo = Executors.newSingleThreadExecutor()
    private val cliente get() = Identity.getAuthorizationClient(activity)

    private fun pedido() = AuthorizationRequest.builder()
        .setRequestedScopes(listOf(Scope(ESCOPO)))
        .build()

    /** Pede autorização; mostra a escolha de conta e o consentimento se for a primeira vez. */
    @Command
    fun autorizar(invoke: Invoke) {
        cliente.authorize(pedido())
            .addOnSuccessListener { r ->
                val pi = r.pendingIntent
                if (r.hasResolution() && pi != null) {
                    startIntentSenderForResult(invoke, IntentSenderRequest.Builder(pi.intentSender).build(), "aoAutorizar")
                } else {
                    invoke.resolve(resumo(r, interativo = false))
                }
            }
            .addOnFailureListener { e ->
                Log.w(TAG, "falha na autorização: ${e.javaClass.simpleName}")
                invoke.reject("Falha na autorização: ${e.message}", "FALHA")
            }
    }

    @ActivityCallback
    private fun aoAutorizar(invoke: Invoke, result: ActivityResult) {
        if (result.resultCode != Activity.RESULT_OK) {
            invoke.reject("Autorização cancelada", "CANCELADO")
            return
        }
        try {
            val r = cliente.getAuthorizationResultFromIntent(result.data)
            invoke.resolve(resumo(r, interativo = true))
        } catch (e: Exception) {
            invoke.reject("Falha na autorização: ${e.message}", "FALHA")
        }
    }

    private fun resumo(r: AuthorizationResult, interativo: Boolean) = JSObject().apply {
        put("autorizado", r.accessToken != null)
        put("interativo", interativo)
        put("escopos", r.grantedScopes.joinToString(" "))
    }

    /**
     * Lê o que estiver no arquivo do spike (pode ter sido gravado pelo desktop), grava uma linha nova
     * do Android e lê de volta. Pede o token em silêncio; se precisar de consentimento, pede para entrar.
     */
    @Command
    fun driveTeste(invoke: Invoke) {
        val inicio = SystemClock.elapsedRealtime()
        cliente.authorize(pedido())
            .addOnSuccessListener { r ->
                val token = r.accessToken
                if (r.hasResolution() || token == null) {
                    invoke.reject("Não autorizado. Toque em Entrar com Google.", "SEM_AUTORIZACAO")
                    return@addOnSuccessListener
                }
                fundo.execute {
                    try {
                        invoke.resolve(testar(Drive(token), inicio))
                    } catch (e: Exception) {
                        Log.w(TAG, "falha no Drive: ${e.javaClass.simpleName}")
                        invoke.reject(e.message ?: "Falha no Drive", "DRIVE")
                    }
                }
            }
            .addOnFailureListener { e -> invoke.reject("Falha na autorização: ${e.message}", "FALHA") }
    }

    private fun testar(drive: Drive, inicio: Long): JSObject {
        val qPasta = "name = '$NOME_PASTA' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
        val pastaExistente = drive.buscar(qPasta)
        val pastaId = pastaExistente ?: drive.criarPasta(NOME_PASTA)

        val existente = drive.buscar("name = '$NOME_ARQUIVO' and '$pastaId' in parents and trashed = false")
        val lidoAntes = existente?.let { drive.ler(it) }
        val conteudo = "Prancheta spike S1.3 · gravado pelo Android em ${System.currentTimeMillis()} (ms desde 1970)"
        val arquivoId = if (existente != null) {
            drive.atualizar(existente, conteudo)
            existente
        } else {
            drive.criarArquivo(NOME_ARQUIVO, pastaId, conteudo)
        }
        val lido = drive.ler(arquivoId)

        return JSObject().apply {
            put("pastaId", pastaId)
            put("pastaNova", pastaExistente == null)
            put("arquivoId", arquivoId)
            put("arquivoNovo", existente == null)
            put("lidoAntes", lidoAntes ?: "")
            put("gravado", conteudo)
            put("lido", lido)
            put("iguais", lido == conteudo)
            put("ms", SystemClock.elapsedRealtime() - inicio)
        }
    }

    companion object {
        private const val TAG = "PranchetaGoogle"
        private const val ESCOPO = "https://www.googleapis.com/auth/drive.file"
        private const val NOME_PASTA = "Prancheta (spike)"
        private const val NOME_ARQUIVO = "teste-s1.3.txt"
    }
}
