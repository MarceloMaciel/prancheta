package dev.prancheta.spike.googleauth

import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import org.json.JSONObject

/**
 * Cliente mínimo do Drive REST (escopo drive.file), sem dependências.
 * Nunca registrar token ou conteúdo em log (invariante 4).
 */
class Drive(private val token: String) {
    class ErroDrive(msg: String) : Exception(msg)

    private fun pedir(
        metodo: String,
        url: String,
        corpo: String? = null,
        tipo: String? = null,
        sobrescreverMetodo: String? = null,
    ): String {
        val c = URL(url).openConnection() as HttpURLConnection
        try {
            c.requestMethod = metodo
            c.connectTimeout = 15_000
            c.readTimeout = 30_000
            c.setRequestProperty("Authorization", "Bearer $token")
            // HttpURLConnection não aceita PATCH; as APIs do Google aceitam este cabeçalho.
            sobrescreverMetodo?.let { c.setRequestProperty("X-HTTP-Method-Override", it) }
            if (corpo != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", tipo ?: "application/json; charset=UTF-8")
                c.outputStream.use { it.write(corpo.toByteArray(Charsets.UTF_8)) }
            }
            val codigo = c.responseCode
            if (codigo !in 200..299) {
                val erro = c.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                val msg = runCatching { JSONObject(erro).getJSONObject("error").getString("message") }.getOrNull()
                throw ErroDrive("Drive HTTP $codigo: ${msg ?: "sem detalhes"}")
            }
            return c.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            c.disconnect()
        }
    }

    private fun q(texto: String) = URLEncoder.encode(texto, "UTF-8")

    fun buscar(consulta: String): String? {
        val r = pedir("GET", "$API?q=${q(consulta)}&fields=files(id)&spaces=drive")
        val arquivos = JSONObject(r).getJSONArray("files")
        return if (arquivos.length() > 0) arquivos.getJSONObject(0).getString("id") else null
    }

    fun criarPasta(nome: String): String {
        val meta = JSONObject().put("name", nome).put("mimeType", "application/vnd.google-apps.folder")
        return JSONObject(pedir("POST", "$API?fields=id", meta.toString())).getString("id")
    }

    fun criarArquivo(nome: String, pastaId: String, conteudo: String): String {
        val fronteira = "prancheta-spike-fronteira"
        val meta = JSONObject().put("name", nome).put("parents", org.json.JSONArray().put(pastaId))
        val corpo = "--$fronteira\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n$meta\r\n" +
            "--$fronteira\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n$conteudo\r\n--$fronteira--"
        val r = pedir("POST", "$UPLOAD?uploadType=multipart&fields=id", corpo, "multipart/related; boundary=$fronteira")
        return JSONObject(r).getString("id")
    }

    fun atualizar(id: String, conteudo: String) {
        pedir("POST", "$UPLOAD/$id?uploadType=media", conteudo, "text/plain; charset=UTF-8", sobrescreverMetodo = "PATCH")
    }

    fun ler(id: String): String = pedir("GET", "$API/$id?alt=media")

    companion object {
        private const val API = "https://www.googleapis.com/drive/v3/files"
        private const val UPLOAD = "https://www.googleapis.com/upload/drive/v3/files"
    }
}
