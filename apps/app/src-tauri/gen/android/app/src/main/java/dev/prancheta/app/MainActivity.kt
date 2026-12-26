package dev.prancheta.app

import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    desenharBarras()
    super.onCreate(savedInstanceState)

    // O Android 15+ sempre desenha o app atrás das barras. O espaço delas (e o do recorte da câmera e
    // do teclado) é reservado aqui, e não no CSS, porque só WebViews novos informam essas medidas.
    val raiz = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(raiz) { view, insets ->
      val espaco = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(espaco.left, espaco.top, espaco.right, espaco.bottom)
      // Já aplicado: o WebView não pode descontar o mesmo espaço de novo.
      WindowInsetsCompat.CONSUMED
    }
    pintarFundo()
  }

  // A troca claro/escuro do sistema não recria a atividade (configChanges no manifesto).
  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    desenharBarras()
    pintarFundo()
  }

  /** Barras transparentes, com ícones claros ou escuros conforme o modo do sistema. */
  private fun desenharBarras() {
    enableEdgeToEdge()
    // Sem o véu que o Android põe atrás dos botões: ali só há o fundo do app.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) window.isNavigationBarContrastEnforced = false
  }

  private fun pintarFundo() {
    findViewById<View>(android.R.id.content)
      .setBackgroundColor(ContextCompat.getColor(this, R.color.fundo))
  }
}
