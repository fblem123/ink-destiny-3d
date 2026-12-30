mergeInto(LibraryManager.library, {
  InkDestiny_IsEmbeddedWebGL: function () {
    return (typeof window !== 'undefined' && typeof window.InkDestinyUnityBridge !== 'undefined') ? 1 : 0;
  },

  InkDestiny_PostEventToWeb: function (jsonPtr) {
    if (typeof window === 'undefined' || !window.InkDestinyUnityBridge || typeof window.InkDestinyUnityBridge.onUnityEvent !== 'function') {
      return;
    }
    var payload = UTF8ToString(jsonPtr);
    try {
      window.InkDestinyUnityBridge.onUnityEvent(payload);
    } catch (err) {
      console.warn('[InkDestinyWebGLBridge] Failed to dispatch event to React host:', err);
    }
  }
});
