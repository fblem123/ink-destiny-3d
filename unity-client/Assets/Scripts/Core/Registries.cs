using System;
using System.Collections.Generic;
using System.Linq;

namespace InkDestiny.Core
{
    public sealed class StoryPackRegistry
    {
        private readonly Dictionary<string, StoryPackData> _packs = new Dictionary<string, StoryPackData>();
        private string _defaultId = "";

        public void Register(StoryPackData pack, bool isDefault = false)
        {
            if (pack == null || string.IsNullOrEmpty(pack.id)) return;
            _packs[pack.id] = pack;
            if (isDefault || string.IsNullOrEmpty(_defaultId))
            {
                _defaultId = pack.id;
            }
        }

        public StoryPackData Get(string id)
        {
            if (!string.IsNullOrEmpty(id) && _packs.TryGetValue(id, out var found))
                return found;
            return GetDefault();
        }

        public StoryPackData GetDefault()
        {
            if (!string.IsNullOrEmpty(_defaultId) && _packs.TryGetValue(_defaultId, out var def))
                return def;
            foreach (var kv in _packs) return kv.Value;
            throw new InvalidOperationException("No StoryPack registered in StoryPackRegistry.");
        }

        public IReadOnlyList<StoryPackData> List() => _packs.Values.ToList();
    }

    public sealed class NarrativeProviderRegistry
    {
        private readonly Dictionary<string, INarrativeProvider> _providers = new Dictionary<string, INarrativeProvider>();

        public void Register(INarrativeProvider provider)
        {
            if (provider == null || string.IsNullOrEmpty(provider.Id)) return;
            _providers[provider.Id] = provider;
        }

        public IReadOnlyList<INarrativeProvider> GetOrdered()
        {
            return _providers.Values.OrderByDescending(p => p.Priority).ToList();
        }
    }
}
