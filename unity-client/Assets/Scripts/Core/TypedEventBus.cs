using System;
using System.Collections.Generic;

namespace InkDestiny.Core
{
    public struct NpcClickedEvent { public string NpcId; }
    public struct ClueClickedEvent { public string ClueId; }
    public struct FocusNpcEvent { public string NpcId; }
    public struct FocusClueEvent { public string ClueId; }
    public struct NavigateToEvent { public float X; public float Y; public float Z; }
    public struct CameraModeChangedEvent { public CameraViewMode Mode; }
    public struct NpcEmotionEvent { public string NpcId; public NpcEmotionCue Cue; }
    public struct WorldUpdatedEvent
    {
        public WorldSceneFlags Flags;
        public bool MindReadActive;
        public List<string> DiscoveredClues;
        public bool Started;
    }
    public struct RewritePulseEvent { public float Intensity; }
    public struct MindUnlockPulseEvent { }
    public struct ResetPlayerEvent { }
    public struct StoryPackChangedEvent { public string StoryPackId; }
    public struct MarkersUpdatedEvent { public List<ProjectedMarkerData> Markers; }

    /// <summary>
    /// Type-safe cross-layer event bus decoupling 3D/2D rendering, Narrative Engine, UI, and WebGL Bridge.
    /// </summary>
    public sealed class TypedEventBus
    {
        private readonly Dictionary<Type, List<Delegate>> _handlers = new Dictionary<Type, List<Delegate>>();

        public Action Subscribe<T>(Action<T> handler)
        {
            var type = typeof(T);
            if (!_handlers.TryGetValue(type, out var list))
            {
                list = new List<Delegate>();
                _handlers[type] = list;
            }
            list.Add(handler);

            return () =>
            {
                if (_handlers.TryGetValue(type, out var current))
                {
                    current.Remove(handler);
                }
            };
        }

        public void Publish<T>(T payload)
        {
            if (!_handlers.TryGetValue(typeof(T), out var list)) return;
            var snapshot = list.ToArray();
            for (var i = 0; i < snapshot.Length; i++)
            {
                ((Action<T>)snapshot[i])?.Invoke(payload);
            }
        }

        public void Clear()
        {
            _handlers.Clear();
        }
    }
}
