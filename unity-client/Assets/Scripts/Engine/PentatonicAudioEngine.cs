using System;
using System.Collections.Generic;
using InkDestiny.Core;
using UnityEngine;

namespace InkDestiny.Engine
{
    /// <summary>
    /// Zero-asset procedural Chinese Pentatonic WebGL/Mobile/PC audio synthesizer.
    /// Pre-generates tiny PCM AudioClips at startup for crisp guzheng-style plucks
    /// and gently plays mood-reactive night pavilion chimes without shipping bulky audio files.
    /// </summary>
    public sealed class PentatonicAudioEngine : MonoBehaviour, IAudioDriver
    {
        private const int SampleRate = 22050;
        private AudioSource _sfxSource;
        private AudioSource _ambientSource;
        private readonly Dictionary<SfxKind, AudioClip> _clips = new Dictionary<SfxKind, AudioClip>();
        private readonly Dictionary<WorldMood, float[]> _scales = new Dictionary<WorldMood, float[]>
        {
            { WorldMood.Moonlit, new[] { 293.66f, 329.63f, 392.00f, 440.00f, 523.25f, 587.33f } },
            { WorldMood.Tense,   new[] { 220.00f, 261.63f, 293.66f, 329.63f, 392.00f } },
            { WorldMood.Exposed, new[] { 196.00f, 220.00f, 261.63f, 329.63f, 392.00f } },
            { WorldMood.Triumph, new[] { 329.63f, 392.00f, 440.00f, 523.25f, 659.25f, 783.99f } },
            { WorldMood.Eclipse, new[] { 146.83f, 174.61f, 220.00f, 261.63f, 293.66f } }
        };

        private bool _enabled = true;
        private WorldMood _mood = WorldMood.Moonlit;
        private float _ambientTimer = 2.4f;
        private int _ambientStep;

        private void Awake()
        {
            _sfxSource = gameObject.AddComponent<AudioSource>();
            _sfxSource.playOnAwake = false;
            _ambientSource = gameObject.AddComponent<AudioSource>();
            _ambientSource.playOnAwake = false;
            _ambientSource.volume = 0.28f;

            _clips[SfxKind.Click] = BuildArpeggioClip("Click", new[] { 587.33f }, 0.14f, 0.0f, 0.25f);
            _clips[SfxKind.ClueFound] = BuildArpeggioClip("ClueFound", new[] { 587.33f, 783.99f, 880.0f }, 0.36f, 0.08f, 0.36f);
            _clips[SfxKind.Contradiction] = BuildArpeggioClip("Contradiction", new[] { 440.0f, 659.25f }, 0.32f, 0.06f, 0.38f);
            _clips[SfxKind.Snapshot] = BuildArpeggioClip("Snapshot", new[] { 523.25f, 659.25f }, 0.28f, 0.07f, 0.3f);
            _clips[SfxKind.Rewrite] = BuildArpeggioClip("Rewrite", new[] { 293.66f, 440.0f, 587.33f, 659.25f, 880.0f }, 0.65f, 0.07f, 0.36f);
            _clips[SfxKind.MindUnlock] = BuildArpeggioClip("MindUnlock", new[] { 523.25f, 659.25f, 783.99f, 1046.5f, 1318.5f }, 0.72f, 0.08f, 0.34f);
            _clips[SfxKind.Ending] = BuildArpeggioClip("Ending", new[] { 392.0f, 440.0f, 523.25f, 659.25f, 783.99f, 1046.5f }, 0.9f, 0.11f, 0.38f);
            _clips[SfxKind.Footstep] = BuildArpeggioClip("Footstep", new[] { 148.0f }, 0.07f, 0.0f, 0.12f);
        }

        private void Update()
        {
            if (!_enabled) return;
            _ambientTimer -= Time.unscaledDeltaTime;
            if (_ambientTimer <= 0f)
            {
                _ambientTimer = UnityEngine.Random.Range(3.2f, 4.8f);
                var scale = _scales[_mood];
                var freq = scale[(_ambientStep * 2 + (_ambientStep % 3)) % scale.Length];
                _ambientStep++;
                var clip = BuildArpeggioClip("AmbientNote", new[] { freq }, 1.6f, 0f, 0.18f);
                _ambientSource.PlayOneShot(clip);
            }
        }

        private static AudioClip BuildArpeggioClip(string name, float[] notes, float noteDur, float spacing, float gain)
        {
            var totalSeconds = (notes.Length - 1) * spacing + noteDur;
            var totalSamples = Mathf.CeilToInt(totalSeconds * SampleRate);
            var data = new float[totalSamples];

            for (var n = 0; n < notes.Length; n++)
            {
                var startSample = Mathf.FloorToInt(n * spacing * SampleRate);
                var noteSamples = Mathf.FloorToInt(noteDur * SampleRate);
                var freq = notes[n];

                for (var i = 0; i < noteSamples && startSample + i < totalSamples; i++)
                {
                    var t = (float)i / SampleRate;
                    var env = Mathf.Min(1f, t / 0.012f) * Mathf.Exp(-t * (4.2f / noteDur));
                    // Warm plucked guzheng fundamental + 2nd & 3rd soft harmonics
                    var s = Mathf.Sin(2f * Mathf.PI * freq * t)
                          + 0.28f * Mathf.Sin(2f * Mathf.PI * freq * 2f * t) * Mathf.Exp(-t * 6f)
                          + 0.12f * Mathf.Sin(2f * Mathf.PI * freq * 3f * t) * Mathf.Exp(-t * 9f);
                    data[startSample + i] += s * env * gain * 0.6f;
                }
            }

            var clip = AudioClip.Create(name, totalSamples, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        public void Play(SfxKind kind)
        {
            if (!_enabled || !_clips.TryGetValue(kind, out var clip)) return;
            _sfxSource.PlayOneShot(clip);
        }

        public void SetAmbientMood(WorldMood mood)
        {
            _mood = mood;
        }

        public void SetEnabled(bool enabled)
        {
            _enabled = enabled;
            if (!enabled)
            {
                _sfxSource.Stop();
                _ambientSource.Stop();
            }
        }
    }
}
