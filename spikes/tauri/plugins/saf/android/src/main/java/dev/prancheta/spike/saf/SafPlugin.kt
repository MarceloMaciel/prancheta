package dev.prancheta.spike.saf

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.util.Base64
import android.util.Log
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.FileNotFoundException
import java.util.concurrent.Executors

@InvokeArg
class CaminhoArgs {
    var caminho: String = ""
}

@InvokeArg
class EscreverArgs {
    var caminho: String = ""

    /** Conteúdo em base64 (a ponte do Tauri só leva JSON). */
    var dados: String = ""
}

@InvokeArg
class CargaArgs {
    var quantidade: Int = 100
}

/**
 * Pasta escolhida pelo usuário via Storage Access Framework, com a mesma forma do
 * `ProvedorArmazenamento` (listar, ler, escrever, apagar) e caminhos relativos à pasta ("a/b/c.bin").
 *
 * Usa `DocumentsContract` direto, sem `DocumentFile`: o `DocumentFile.findFile` consulta o provedor
 * uma vez por filho e fica lento com muitos arquivos (risco anotado no backlog).
 */
@TauriPlugin
class SafPlugin(private val activity: Activity) : Plugin(activity) {
    private val fundo = Executors.newSingleThreadExecutor()
    private val prefs get() = activity.getSharedPreferences("saf", Context.MODE_PRIVATE)
    private val cr get() = activity.contentResolver
    private val raiz: Uri? get() = prefs.getString(CHAVE_RAIZ, null)?.let(Uri::parse)

    // ---------- comandos ----------

    @Command
    fun estado(invoke: Invoke) = emFundo(invoke) { invoke.resolve(montarEstado()) }

    @Command
    fun escolherPasta(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION or
                Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION,
        )
        startActivityForResult(invoke, intent, "aoEscolher")
    }

    @ActivityCallback
    private fun aoEscolher(invoke: Invoke, result: ActivityResult) {
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            invoke.reject("Nenhuma pasta escolhida", "CANCELADO")
            return
        }
        emFundo(invoke) {
            cr.takePersistableUriPermission(uri, LEITURA_ESCRITA)
            // Há limite de permissões persistentes por app: solta a pasta anterior, se for outra.
            raiz?.takeIf { it != uri }?.let { antiga ->
                runCatching { cr.releasePersistableUriPermission(antiga, LEITURA_ESCRITA) }
            }
            prefs.edit().putString(CHAVE_RAIZ, uri.toString()).apply()
            invoke.resolve(montarEstado())
        }
    }

    @Command
    fun listar(invoke: Invoke) = emFundo(invoke) {
        val args = invoke.parseArgs(CaminhoArgs::class.java)
        val (arvore, id) = exigir(args.caminho)
        val inicio = SystemClock.elapsedRealtime()
        val entradas = filhos(arvore, id)
        val lista = JSArray()
        entradas.forEach { e ->
            lista.put(JSObject().apply {
                put("nome", e.nome)
                put("pasta", e.pasta)
                put("tamanho", e.tamanho)
                put("modificadoEm", e.modificadoEm)
            })
        }
        invoke.resolve(JSObject().apply {
            put("entradas", lista)
            put("ms", SystemClock.elapsedRealtime() - inicio)
        })
    }

    @Command
    fun ler(invoke: Invoke) = emFundo(invoke) {
        val args = invoke.parseArgs(CaminhoArgs::class.java)
        val (arvore, id) = exigir(args.caminho)
        val bytes = cr.openInputStream(docUri(arvore, id))!!.use { it.readBytes() }
        invoke.resolve(JSObject().apply { put("dados", Base64.encodeToString(bytes, Base64.NO_WRAP)) })
    }

    @Command
    fun escrever(invoke: Invoke) = emFundo(invoke) {
        val args = invoke.parseArgs(EscreverArgs::class.java)
        val arvore = raizOuErro()
        val partes = segmentos(args.caminho)
        require(partes.isNotEmpty()) { "Caminho vazio" }
        val pai = localizar(arvore, partes.dropLast(1), criarPastas = true)!!
        val nome = partes.last()
        val existente = filhos(arvore, pai).firstOrNull { it.nome == nome }
        val uri = if (existente != null) {
            docUri(arvore, existente.id)
        } else {
            criarArquivo(arvore, pai, nome)
        }
        // "wt" trunca: sem o "t", alguns provedores deixam lixo do conteúdo anterior no fim.
        cr.openOutputStream(uri, "wt")!!.use { it.write(Base64.decode(args.dados, Base64.NO_WRAP)) }
        invoke.resolve(JSObject().apply {
            put("criado", existente == null)
            put("nomeGravado", nomeDe(uri))
        })
    }

    @Command
    fun apagar(invoke: Invoke) = emFundo(invoke) {
        val args = invoke.parseArgs(CaminhoArgs::class.java)
        val arvore = raizOuErro()
        val id = localizar(arvore, segmentos(args.caminho))
        // Apagar o que não existe não é erro (mesma semântica do provedor).
        val apagou = id != null && DocumentsContract.deleteDocument(cr, docUri(arvore, id))
        invoke.resolve(JSObject().apply { put("apagou", apagou) })
    }

    /**
     * Mede o caso dos logs de sync: grava `quantidade` arquivos novos de 1 KB em `carga/`
     * (somando aos que já existem, para testar pastas cada vez maiores) e depois lista a pasta.
     */
    @Command
    fun carga(invoke: Invoke) = emFundo(invoke) {
        val args = invoke.parseArgs(CargaArgs::class.java)
        val arvore = raizOuErro()
        val pasta = localizar(arvore, listOf("carga"), criarPastas = true)!!
        val jaExistiam = filhos(arvore, pasta).size
        val dados = ByteArray(1024) { (it % 251).toByte() }

        val inicio = SystemClock.elapsedRealtime()
        for (i in 0 until args.quantidade) {
            val nome = "%06d.bin".format(jaExistiam + i)
            val uri = criarArquivo(arvore, pasta, nome)
            cr.openOutputStream(uri, "wt")!!.use { it.write(dados) }
        }
        val msEscrever = SystemClock.elapsedRealtime() - inicio

        val inicioLista = SystemClock.elapsedRealtime()
        val total = filhos(arvore, pasta).size
        val msListar = SystemClock.elapsedRealtime() - inicioLista

        invoke.resolve(JSObject().apply {
            put("escritos", args.quantidade)
            put("msEscrever", msEscrever)
            put("msPorArquivo", if (args.quantidade > 0) msEscrever.toDouble() / args.quantidade else 0.0)
            put("totalNaPasta", total)
            put("msListar", msListar)
        })
    }

    // ---------- SAF ----------

    private data class Entrada(
        val id: String,
        val nome: String,
        val pasta: Boolean,
        val tamanho: Long,
        val modificadoEm: Long,
    )

    private fun montarEstado() = JSObject().apply {
        val r = raiz
        put("escolhida", r != null)
        put("permissoesGuardadas", cr.persistedUriPermissions.size)
        if (r == null) return@apply
        put("uri", r.toString())
        put(
            "permissaoPersistente",
            cr.persistedUriPermissions.any { it.uri == r && it.isReadPermission && it.isWritePermission },
        )
        try {
            val id = DocumentsContract.getTreeDocumentId(r)
            put("nome", nomeDe(docUri(r, id)))
            put("itensNaRaiz", filhos(r, id).size)
            put("acessivel", true)
        } catch (e: Exception) {
            put("acessivel", false)
            put("erro", e.javaClass.simpleName)
        }
    }

    private fun docUri(arvore: Uri, id: String) = DocumentsContract.buildDocumentUriUsingTree(arvore, id)

    private fun filhos(arvore: Uri, id: String): List<Entrada> {
        val uri = DocumentsContract.buildChildDocumentsUriUsingTree(arvore, id)
        val colunas = arrayOf(
            Document.COLUMN_DOCUMENT_ID,
            Document.COLUMN_DISPLAY_NAME,
            Document.COLUMN_MIME_TYPE,
            Document.COLUMN_SIZE,
            Document.COLUMN_LAST_MODIFIED,
        )
        val lista = mutableListOf<Entrada>()
        cr.query(uri, colunas, null, null, null)?.use { c ->
            while (c.moveToNext()) {
                lista += Entrada(
                    id = c.getString(0),
                    nome = c.getString(1) ?: "",
                    pasta = c.getString(2) == Document.MIME_TYPE_DIR,
                    tamanho = if (c.isNull(3)) 0 else c.getLong(3),
                    modificadoEm = if (c.isNull(4)) 0 else c.getLong(4),
                )
            }
        }
        return lista
    }

    private fun nomeDe(uri: Uri): String? =
        cr.query(uri, arrayOf(Document.COLUMN_DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0) else null
        }

    /** ID do documento no caminho, a partir da raiz; `null` se algum trecho não existir. */
    private fun localizar(arvore: Uri, partes: List<String>, criarPastas: Boolean = false): String? {
        var id = DocumentsContract.getTreeDocumentId(arvore)
        for (parte in partes) {
            val filho = filhos(arvore, id).firstOrNull { it.nome == parte }
            id = when {
                filho != null -> filho.id
                criarPastas -> {
                    val nova = DocumentsContract.createDocument(cr, docUri(arvore, id), Document.MIME_TYPE_DIR, parte)
                        ?: throw IllegalStateException("Não consegui criar a pasta $parte")
                    DocumentsContract.getDocumentId(nova)
                }
                else -> return null
            }
        }
        return id
    }

    private fun criarArquivo(arvore: Uri, pai: String, nome: String): Uri =
        // octet-stream: o provedor não acrescenta extensão ao nome.
        DocumentsContract.createDocument(cr, docUri(arvore, pai), "application/octet-stream", nome)
            ?: throw IllegalStateException("Não consegui criar $nome")

    private fun segmentos(caminho: String) = caminho.split('/').filter { it.isNotEmpty() }

    private fun raizOuErro(): Uri = raiz ?: throw SemPasta()

    private fun exigir(caminho: String): Pair<Uri, String> {
        val arvore = raizOuErro()
        val id = localizar(arvore, segmentos(caminho)) ?: throw FileNotFoundException(caminho)
        return arvore to id
    }

    private class SemPasta : Exception("Nenhuma pasta escolhida")

    private fun emFundo(invoke: Invoke, bloco: () -> Unit) {
        fundo.execute {
            try {
                bloco()
            } catch (e: SemPasta) {
                invoke.reject(e.message, "SEM_PASTA")
            } catch (e: SecurityException) {
                Log.w(TAG, "sem permissão na pasta: ${e.javaClass.simpleName}")
                invoke.reject("Sem permissão na pasta. Escolha a pasta de novo.", "SEM_PERMISSAO")
            } catch (e: FileNotFoundException) {
                invoke.reject("Não encontrado: ${e.message}", "NAO_ENCONTRADO")
            } catch (e: Exception) {
                Log.w(TAG, "falha no SAF: ${e.javaClass.simpleName}")
                invoke.reject("Falha: ${e.message}", "FALHA")
            }
        }
    }

    companion object {
        private const val TAG = "SafPlugin"
        private const val CHAVE_RAIZ = "raiz"
        private const val LEITURA_ESCRITA =
            Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
    }
}
