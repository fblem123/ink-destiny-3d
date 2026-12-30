using System;
using System.Collections.Generic;
using InkDestiny.Core;
using UnityEngine;

namespace InkDestiny.Scene2D3D
{
    public struct ObstacleBounds
    {
        public float MinX, MaxX, MinZ, MaxZ;
    }

    public interface ISceneWorldHandle
    {
        GameObject Root { get; }
        IReadOnlyList<ObstacleBounds> Colliders { get; }
        void SetMood(WorldMood mood);
        void SyncFlags(WorldSceneFlags flags, bool mindReadActive);
        void TriggerRewritePulse();
        void TriggerMindPulse();
        void Tick(float elapsed, float dt);
        void Dispose();
    }

    /// <summary>
    /// Extension Point for hot-swappable 3D scene themes in Unity
    /// (e.g. pavilion_night, penthouse_gala, immortal_peak).
    /// </summary>
    public interface ISceneThemeBuilder
    {
        string ThemeId { get; }
        string DisplayName { get; }
        ISceneWorldHandle Build(Transform parent, StoryPackData pack);
    }

    public sealed class SceneThemeRegistry
    {
        private readonly Dictionary<string, ISceneThemeBuilder> _builders = new Dictionary<string, ISceneThemeBuilder>();
        private string _fallbackId = "";

        public void Register(ISceneThemeBuilder builder, bool isDefault = false)
        {
            if (builder == null || string.IsNullOrEmpty(builder.ThemeId)) return;
            _builders[builder.ThemeId] = builder;
            if (isDefault || string.IsNullOrEmpty(_fallbackId)) _fallbackId = builder.ThemeId;
        }

        public ISceneThemeBuilder Resolve(string themeId)
        {
            if (!string.IsNullOrEmpty(themeId) && _builders.TryGetValue(themeId, out var found))
                return found;
            if (!string.IsNullOrEmpty(_fallbackId) && _builders.TryGetValue(_fallbackId, out var def))
                return def;
            throw new InvalidOperationException($"No Unity ISceneThemeBuilder registered for '{themeId}'.");
        }
    }
}
