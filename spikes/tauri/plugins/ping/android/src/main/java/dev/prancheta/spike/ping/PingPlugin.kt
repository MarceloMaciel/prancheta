package dev.prancheta.spike.ping

import android.app.Activity
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class PingArgs {
    var value: String? = null
}

@TauriPlugin
class PingPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun ping(invoke: Invoke) {
        val args = invoke.parseArgs(PingArgs::class.java)
        val ret = JSObject()
        ret.put(
            "value",
            "android (Kotlin) ${Build.MANUFACTURER} ${Build.MODEL}, API ${Build.VERSION.SDK_INT}: ${args.value.orEmpty()}"
        )
        invoke.resolve(ret)
    }
}
