package dev.prancheta.spike.voz

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import androidx.core.content.ContextCompat
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class OuvirArgs {
    /** "padrao" = createSpeechRecognizer + EXTRA_PREFER_OFFLINE; "noDispositivo" = createOnDeviceSpeechRecognizer. */
    var motor: String = "padrao"
}

/**
 * Nunca registrar o texto reconhecido em log (invariante 4): só estados, códigos e tempos.
 * SpeechRecognizer só pode ser usado na main thread.
 */
@TauriPlugin(
    permissions = [
        Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "microfone"),
    ]
)
class VozPlugin(private val activity: Activity) : Plugin(activity) {
    private val ctx: Context get() = activity.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private var reconhecedor: SpeechRecognizer? = null
    private var pendente: Invoke? = null

    private fun intentPtBr(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, IDIOMA)
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
    }

    private fun temNoDispositivo() =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && SpeechRecognizer.isOnDeviceRecognitionAvailable(ctx)

    @Command
    fun disponibilidade(invoke: Invoke) {
        val ret = JSObject()
        ret.put("api", Build.VERSION.SDK_INT)
        ret.put("reconhecedor", SpeechRecognizer.isRecognitionAvailable(ctx))
        ret.put("noDispositivo", temNoDispositivo())
        ret.put("servicoPadrao", Settings.Secure.getString(ctx.contentResolver, "voice_recognition_service") ?: "")
        ret.put("microfone", getPermissionState("microfone") == PermissionState.GRANTED)

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || !temNoDispositivo()) {
            invoke.resolve(ret)
            return
        }
        // Android 13+: pergunta ao motor no aparelho quais idiomas estão instalados.
        main.post {
            val r = SpeechRecognizer.createOnDeviceSpeechRecognizer(ctx)
            r.checkRecognitionSupport(
                intentPtBr(),
                ContextCompat.getMainExecutor(ctx),
                object : RecognitionSupportCallback {
                    override fun onSupportResult(s: RecognitionSupport) {
                        ret.put("idiomasInstalados", JSArray(s.installedOnDeviceLanguages))
                        ret.put("idiomasPendentes", JSArray(s.pendingOnDeviceLanguages))
                        ret.put("ptBrInstalado", s.installedOnDeviceLanguages.any { it.equals(IDIOMA, ignoreCase = true) })
                        r.destroy()
                        invoke.resolve(ret)
                    }

                    override fun onError(error: Int) {
                        ret.put("erroSuporte", nomeErro(error))
                        r.destroy()
                        invoke.resolve(ret)
                    }
                },
            )
        }
    }

    /** Android 13+: pede ao motor no aparelho para baixar o pacote pt-BR. */
    @Command
    fun baixarPacote(invoke: Invoke) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || !temNoDispositivo()) {
            invoke.reject("Download de pacote só no Android 13+ com reconhecimento no aparelho", "NAO_SUPORTADO")
            return
        }
        main.post {
            val r = SpeechRecognizer.createOnDeviceSpeechRecognizer(ctx)
            r.triggerModelDownload(intentPtBr())
            r.destroy()
            invoke.resolve()
        }
    }

    @Command
    fun ouvir(invoke: Invoke) {
        val args = invoke.parseArgs(OuvirArgs::class.java)
        if (getPermissionState("microfone") != PermissionState.GRANTED) {
            invoke.reject("Sem permissão de microfone", "SEM_PERMISSAO")
            return
        }
        main.post {
            if (pendente != null) {
                invoke.reject("Já está ouvindo", "OCUPADO")
                return@post
            }
            val noDispositivo = args.motor == "noDispositivo" && temNoDispositivo()
            val r = if (noDispositivo) {
                SpeechRecognizer.createOnDeviceSpeechRecognizer(ctx)
            } else {
                SpeechRecognizer.createSpeechRecognizer(ctx)
            }
            reconhecedor = r
            pendente = invoke
            val t = Tempos(inicio = SystemClock.elapsedRealtime())
            r.setRecognitionListener(Ouvinte(t, if (noDispositivo) "noDispositivo" else "padrao"))
            Log.i(TAG, "ouvir motor=${args.motor} noDispositivo=$noDispositivo")
            r.startListening(intentPtBr())
        }
    }

    /** Para de gravar e processa o que já foi dito. */
    @Command
    fun parar(invoke: Invoke) {
        main.post { reconhecedor?.stopListening() }
        invoke.resolve()
    }

    @Command
    fun cancelar(invoke: Invoke) {
        main.post {
            reconhecedor?.cancel()
            pendente?.reject("Cancelado", "CANCELADO")
            encerrar()
        }
        invoke.resolve()
    }

    private fun encerrar() {
        reconhecedor?.destroy()
        reconhecedor = null
        pendente = null
    }

    private fun estado(nome: String) {
        trigger("estado", JSObject().apply { put("estado", nome) })
    }

    private data class Tempos(
        val inicio: Long,
        var pronto: Long? = null,
        var inicioFala: Long? = null,
        var fimFala: Long? = null,
        var primeiroParcial: Long? = null,
    )

    private inner class Ouvinte(private val t: Tempos, private val motor: String) : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {
            t.pronto = SystemClock.elapsedRealtime()
            estado("pronto")
        }

        override fun onBeginningOfSpeech() {
            t.inicioFala = SystemClock.elapsedRealtime()
            estado("falando")
        }

        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}

        override fun onEndOfSpeech() {
            t.fimFala = SystemClock.elapsedRealtime()
            estado("processando")
        }

        override fun onError(error: Int) {
            Log.w(TAG, "erro ${nomeErro(error)} ($error)")
            pendente?.reject(nomeErro(error), "ERRO_$error")
            encerrar()
        }

        override fun onPartialResults(partialResults: Bundle?) {
            val texto = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: return
            if (t.primeiroParcial == null) t.primeiroParcial = SystemClock.elapsedRealtime()
            trigger("parcial", JSObject().apply { put("texto", texto) })
        }

        override fun onResults(results: Bundle?) {
            val agora = SystemClock.elapsedRealtime()
            val textos = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()
            val confiancas = results?.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES)
            val ret = JSObject()
            ret.put("texto", textos.firstOrNull() ?: "")
            ret.put("alternativas", JSArray(textos))
            ret.put("confianca", confiancas?.firstOrNull()?.toDouble() ?: -1.0)
            ret.put("motor", motor)
            // Latência do critério de aceite: fim da fala → texto final.
            ret.put("latenciaMs", t.fimFala?.let { agora - it } ?: -1)
            ret.put("ateProntoMs", t.pronto?.let { it - t.inicio } ?: -1)
            ret.put("ateParcialMs", t.primeiroParcial?.let { p -> t.inicioFala?.let { p - it } } ?: -1)
            Log.i(TAG, "resultado motor=$motor latenciaMs=${ret.optLong("latenciaMs")} alternativas=${textos.size}")
            pendente?.resolve(ret)
            encerrar()
        }

        override fun onEvent(eventType: Int, params: Bundle?) {}
    }

    companion object {
        private const val TAG = "PranchetaVoz"
        private const val IDIOMA = "pt-BR"

        fun nomeErro(codigo: Int): String = when (codigo) {
            SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Tempo esgotado na rede"
            SpeechRecognizer.ERROR_NETWORK -> "Erro de rede (pacote offline ausente?)"
            SpeechRecognizer.ERROR_AUDIO -> "Erro ao gravar áudio"
            SpeechRecognizer.ERROR_SERVER -> "Erro no servidor de reconhecimento"
            SpeechRecognizer.ERROR_CLIENT -> "Erro no cliente"
            SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "Nenhuma fala detectada"
            SpeechRecognizer.ERROR_NO_MATCH -> "Não entendi"
            SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Reconhecedor ocupado"
            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Sem permissão de microfone"
            SpeechRecognizer.ERROR_TOO_MANY_REQUESTS -> "Muitas requisições"
            SpeechRecognizer.ERROR_SERVER_DISCONNECTED -> "Serviço de reconhecimento desconectado"
            SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED -> "Idioma pt-BR não suportado"
            SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> "Pacote pt-BR indisponível (baixar o pacote offline)"
            SpeechRecognizer.ERROR_CANNOT_CHECK_SUPPORT -> "Não foi possível verificar o suporte"
            else -> "Erro $codigo"
        }
    }
}
