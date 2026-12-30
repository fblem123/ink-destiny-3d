import { eventBus } from '../core/eventBus';
import { gameStore } from '../core/gameStore';
import type {
  CameraMode,
  ChatTurn,
  DialogueOption,
  FateOriginId,
  GameState,
  LlmConfig,
  NpcId,
  RewritePreset,
  StoryPackId,
} from '../core/types';
import { audioEngine } from './audioEngine';
import { generateFreeDialogueReply } from './dialogueEngine';
import { evaluateMindReadProgression } from './mindReadSystem';
import { buildPresetRewriteResult, executeCustomScriptRewrite } from './scriptRewriteEngine';

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function syncSceneState(state: GameState): void {
  audioEngine.setAmbientMood(state.worldFlags.mood);
  eventBus.emit('scene:worldUpdated', {
    flags: state.worldFlags,
    mindReadActive: state.mindRead.status === 'unlocked' && state.mindRead.enabled,
    discoveredClues: state.discoveredClues,
  });
}

function runMindReadCheckAndSync(): void {
  const before = gameStore.getState();
  const pack = gameStore.getActivePack();
  const evalRes = evaluateMindReadProgression(before, pack);

  if (
    evalRes.nextMindRead.status !== before.mindRead.status ||
    evalRes.nextMindRead.inspectedJade !== before.mindRead.inspectedJade ||
    evalRes.nextMindRead.sawContradiction !== before.mindRead.sawContradiction
  ) {
    gameStore.setState((prev) => ({
      ...prev,
      mindRead: evalRes.nextMindRead,
      eventLog: evalRes.logMessage ? [evalRes.logMessage, ...prev.eventLog].slice(0, 14) : prev.eventLog,
    }));
  }

  if (evalRes.justUnlocked) {
    audioEngine.playMindUnlock();
    eventBus.emit('scene:mindUnlockPulse', {});
  }

  syncSceneState(gameStore.getState());
}

export const storyEngine = {
  startWithOrigin(originId: FateOriginId, storyPackId?: StoryPackId): void {
    const prevPackId = gameStore.getState().storyPackId;
    gameStore.reset(originId, storyPackId);
    audioEngine.startAmbient();
    audioEngine.playRewrite();
    const nextPackId = gameStore.getState().storyPackId;
    if (nextPackId !== prevPackId) {
      eventBus.emit('scene:storyPackChanged', { storyPackId: nextPackId });
    }
    // Capture initial entry checkpoint automatically
    const origin = gameStore.getActivePack().origins.find((o) => o.id === originId);
    gameStore.captureSnapshot(`初入水榭 · ${origin?.name ?? '开局'}`);
    eventBus.emit('scene:resetPlayer', {});
    syncSceneState(gameStore.getState());
  },

  switchStoryPack(storyPackId: StoryPackId): void {
    gameStore.reset(null, storyPackId);
    eventBus.emit('scene:storyPackChanged', { storyPackId });
    eventBus.emit('scene:focusNpc', { npcId: null });
    eventBus.emit('scene:focusClue', { clueId: null });
    eventBus.emit('scene:resetPlayer', {});
    syncSceneState(gameStore.getState());
  },

  restartToTitle(): void {
    gameStore.reset(null);
    eventBus.emit('scene:focusNpc', { npcId: null });
    eventBus.emit('scene:focusClue', { clueId: null });
    eventBus.emit('scene:resetPlayer', {});
    syncSceneState(gameStore.getState());
  },

  setCameraMode(mode: CameraMode): void {
    audioEngine.playClick();
    gameStore.setState((prev) => ({ ...prev, cameraMode: mode }));
    eventBus.emit('scene:cameraMode', { mode });
  },

  toggleAudio(): void {
    gameStore.setState((prev) => {
      const next = !prev.audioEnabled;
      audioEngine.syncEnabled(next);
      return { ...prev, audioEnabled: next };
    });
  },

  toggleMindReadVision(): void {
    const state = gameStore.getState();
    if (state.mindRead.status !== 'unlocked') {
      this.setFateModalOpen(true);
      return;
    }
    audioEngine.playClick();
    gameStore.setState((prev) => ({
      ...prev,
      mindRead: {
        ...prev.mindRead,
        enabled: !prev.mindRead.enabled,
      },
    }));
    syncSceneState(gameStore.getState());
  },

  dismissMindUnlockBanner(): void {
    gameStore.setState((prev) => ({
      ...prev,
      mindRead: { ...prev.mindRead, justUnlockedBanner: false },
    }));
  },

  setScriptPanelOpen(open: boolean): void {
    audioEngine.playClick();
    gameStore.setState((prev) => ({ ...prev, scriptPanelOpen: open }));
  },

  setFateModalOpen(open: boolean): void {
    audioEngine.playClick();
    gameStore.setState((prev) => ({ ...prev, fateModalOpen: open }));
  },

  setSnapshotModalOpen(open: boolean): void {
    audioEngine.playClick();
    gameStore.setState((prev) => ({ ...prev, snapshotModalOpen: open }));
  },

  setSettingsModalOpen(open: boolean): void {
    audioEngine.playClick();
    gameStore.setState((prev) => ({ ...prev, settingsModalOpen: open }));
  },

  updateLlmConfig(cfg: LlmConfig): void {
    gameStore.setState((prev) => ({ ...prev, llmConfig: cfg }));
  },

  saveManualSnapshot(customLabel?: string): void {
    const state = gameStore.getState();
    const label =
      customLabel?.trim() ||
      `第 ${state.currentAct} 幕节点 · 偏离 ${state.divergence}%`;
    gameStore.captureSnapshot(label);
    audioEngine.playSnapshot();
    gameStore.setState((prev) => ({
      ...prev,
      eventLog: [`【墨卷留影】已保存回溯快照「${label}」。`, ...prev.eventLog].slice(0, 14),
    }));
  },

  rewindToSnapshot(snapshotId: string): void {
    const ok = gameStore.restoreSnapshot(snapshotId);
    if (!ok) return;
    audioEngine.playRewrite();
    eventBus.emit('scene:focusNpc', { npcId: null });
    eventBus.emit('scene:focusClue', { clueId: null });
    eventBus.emit('scene:rewritePulse', { intensity: 0.75 });
    syncSceneState(gameStore.getState());
  },

  deleteSnapshot(snapshotId: string): void {
    audioEngine.playClick();
    gameStore.deleteSnapshot(snapshotId);
  },

  navigateToPosition(position: [number, number, number]): void {
    audioEngine.playClick();
    eventBus.emit('scene:navigateTo', { position });
  },

  restoreCloudState(snapshot: GameState): void {
    audioEngine.playClueFound();
    const prevPack = gameStore.getState().storyPackId;
    gameStore.setState((prev) => ({
      ...snapshot,
      storyPackId: snapshot.storyPackId || prev.storyPackId,
      snapshots: snapshot.snapshots ?? prev.snapshots,
      snapshotModalOpen: false,
      llmConfig: prev.llmConfig,
      settingsModalOpen: false,
      eventLog: ['【读档成功】已恢复你的穿书进度！', ...(snapshot.eventLog || [])].slice(0, 14),
    }));
    const nextPack = gameStore.getState().storyPackId;
    if (nextPack !== prevPack) {
      eventBus.emit('scene:storyPackChanged', { storyPackId: nextPack });
    }
    eventBus.emit('scene:focusNpc', { npcId: null });
    eventBus.emit('scene:focusClue', { clueId: null });
    syncSceneState(gameStore.getState());
  },

  inspectClue(clueId: string): void {
    const pack = gameStore.getActivePack();
    const clue = pack.clues.find((c) => c.id === clueId);
    if (!clue) return;

    const prevState = gameStore.getState();
    const isNew = !prevState.discoveredClues.includes(clueId);

    if (isNew) {
      audioEngine.playClueFound();
    } else {
      audioEngine.playClick();
    }

    gameStore.setState((prev) => {
      const nextClues = isNew ? [...prev.discoveredClues, clueId] : prev.discoveredClues;

      const nextBeats = { ...prev.beats };
      for (const beatDef of pack.beats) {
        if (beatDef.revealByClueIds?.includes(clueId)) {
          nextBeats[beatDef.id] = {
            ...nextBeats[beatDef.id],
            revealedRedacted: true,
          };
        }
      }

      const nextLogs = isNew
        ? [`【发现线索】${clue.name} — ${clue.plotHint}`, ...prev.eventLog].slice(0, 14)
        : prev.eventLog;

      return {
        ...prev,
        activeNpcId: null,
        activeClueModalId: clueId,
        discoveredClues: nextClues,
        divergence: isNew ? clamp(prev.divergence + (clue.keyClue ? 6 : 3)) : prev.divergence,
        beats: nextBeats,
        mindRead: clue.triggersResonance
          ? { ...prev.mindRead, inspectedJade: true }
          : prev.mindRead,
        eventLog: nextLogs,
      };
    });

    eventBus.emit('scene:focusNpc', { npcId: null });
    eventBus.emit('scene:focusClue', { clueId });
    runMindReadCheckAndSync();
  },

  closeClueModal(): void {
    gameStore.setState((prev) => ({ ...prev, activeClueModalId: null }));
    eventBus.emit('scene:focusClue', { clueId: null });
  },

  openNpcDialogue(npcId: NpcId): void {
    const pack = gameStore.getActivePack();
    const npc = pack.npcs.find((n) => n.id === npcId);
    if (!npc) return;

    audioEngine.playClick();
    gameStore.setState((prev) => {
      const existing = prev.conversations[npcId] ?? [];
      const nextConv: ChatTurn[] =
        existing.length > 0
          ? existing
          : [
              {
                id: makeId('greet'),
                speaker: npcId,
                speakerName: npc.name,
                text: npc.greeting,
                innerThought: npc.greetingThought,
                timestamp: Date.now(),
              },
            ];

      return {
        ...prev,
        activeClueModalId: null,
        activeNpcId: npcId,
        conversations: {
          ...prev.conversations,
          [npcId]: nextConv,
        },
        npcs: {
          ...prev.npcs,
          [npcId]: {
            ...prev.npcs[npcId],
            talkedCount: prev.npcs[npcId].talkedCount + 1,
          },
        },
      };
    });

    eventBus.emit('scene:focusClue', { clueId: null });
    eventBus.emit('scene:focusNpc', { npcId });
  },

  closeNpcDialogue(): void {
    gameStore.setState((prev) => ({ ...prev, activeNpcId: null }));
    eventBus.emit('scene:focusNpc', { npcId: null });
  },

  selectDialogueOption(npcId: NpcId, option: DialogueOption): void {
    const pack = gameStore.getActivePack();
    const npc = pack.npcs.find((n) => n.id === npcId);
    if (!npc) return;

    if (option.marksContradiction) {
      audioEngine.playContradiction();
      eventBus.emit('scene:npcEmotion', { npcId, cue: 'shock' });
    } else if ((option.trustDelta ?? 0) >= 12) {
      audioEngine.playClick();
      eventBus.emit('scene:npcEmotion', { npcId, cue: 'trust' });
    } else {
      audioEngine.playClick();
    }

    const playerTurn: ChatTurn = {
      id: makeId('p'),
      speaker: 'player',
      speakerName: pack.protagonistName,
      text: option.label,
      timestamp: Date.now(),
    };
    const npcTurn: ChatTurn = {
      id: makeId('n'),
      speaker: npcId,
      speakerName: npc.name,
      text: option.npcReply,
      innerThought: option.innerThought,
      timestamp: Date.now() + 1,
    };

    gameStore.setState((prev) => {
      const curNpc = prev.npcs[npcId];
      const usedOptionIds = curNpc.usedOptionIds.includes(option.id)
        ? curNpc.usedOptionIds
        : [...curNpc.usedOptionIds, option.id];

      return {
        ...prev,
        divergence: clamp(prev.divergence + (option.divergenceDelta ?? 0)),
        canonPressure: clamp(prev.canonPressure - Math.max(0, Math.round((option.divergenceDelta ?? 0) * 0.4))),
        worldFlags: option.setFlag ? { ...prev.worldFlags, ...option.setFlag } : prev.worldFlags,
        mindRead: option.marksContradiction
          ? { ...prev.mindRead, sawContradiction: true }
          : prev.mindRead,
        npcs: {
          ...prev.npcs,
          [npcId]: {
            ...curNpc,
            trust: clamp(curNpc.trust + (option.trustDelta ?? 0)),
            suspicion: clamp(curNpc.suspicion + (option.suspicionDelta ?? 0)),
            usedOptionIds,
          },
        },
        conversations: {
          ...prev.conversations,
          [npcId]: [...(prev.conversations[npcId] ?? []), playerTurn, npcTurn],
        },
        eventLog: option.narrativeLog
          ? [option.narrativeLog, ...prev.eventLog].slice(0, 14)
          : prev.eventLog,
      };
    });

    runMindReadCheckAndSync();
  },

  presentClueToNpc(npcId: NpcId, clueId: string): void {
    const pack = gameStore.getActivePack();
    const npc = pack.npcs.find((n) => n.id === npcId);
    const clue = pack.clues.find((c) => c.id === clueId);
    if (!npc || !clue) return;

    const reaction = npc.clueReactions[clueId];
    if (!reaction) return;

    if (reaction.marksContradiction || reaction.trustDelta < 0) {
      audioEngine.playContradiction();
      eventBus.emit('scene:npcEmotion', { npcId, cue: 'shock' });
    } else {
      audioEngine.playClueFound();
      eventBus.emit('scene:npcEmotion', { npcId, cue: 'trust' });
    }

    const playerTurn: ChatTurn = {
      id: makeId('pc'),
      speaker: 'player',
      speakerName: pack.protagonistName,
      text: `（出示【${clue.name}】）这件东西，${npc.name}可认得？`,
      clueUsedName: clue.name,
      timestamp: Date.now(),
    };
    const npcTurn: ChatTurn = {
      id: makeId('nc'),
      speaker: npcId,
      speakerName: npc.name,
      text: reaction.reply,
      innerThought: reaction.thought,
      timestamp: Date.now() + 1,
    };

    gameStore.setState((prev) => {
      const curNpc = prev.npcs[npcId];
      const already = curNpc.presentedClueIds.includes(clueId);
      return {
        ...prev,
        divergence: already ? prev.divergence : clamp(prev.divergence + reaction.divergenceDelta),
        canonPressure: already
          ? prev.canonPressure
          : clamp(prev.canonPressure - Math.round(reaction.divergenceDelta * 0.5)),
        worldFlags: reaction.setFlag ? { ...prev.worldFlags, ...reaction.setFlag } : prev.worldFlags,
        mindRead: reaction.marksContradiction
          ? { ...prev.mindRead, sawContradiction: true }
          : prev.mindRead,
        npcs: {
          ...prev.npcs,
          [npcId]: {
            ...curNpc,
            trust: already ? curNpc.trust : clamp(curNpc.trust + reaction.trustDelta),
            suspicion: already ? curNpc.suspicion : clamp(curNpc.suspicion + reaction.suspicionDelta),
            presentedClueIds: already ? curNpc.presentedClueIds : [...curNpc.presentedClueIds, clueId],
          },
        },
        conversations: {
          ...prev.conversations,
          [npcId]: [...(prev.conversations[npcId] ?? []), playerTurn, npcTurn],
        },
        eventLog: [reaction.narrativeLog, ...prev.eventLog].slice(0, 14),
      };
    });

    runMindReadCheckAndSync();
  },

  async sendFreeDialogue(npcId: NpcId, rawInput: string): Promise<void> {
    const trimmed = rawInput.trim();
    if (!trimmed) return;
    const pack = gameStore.getActivePack();
    const npc = pack.npcs.find((n) => n.id === npcId);
    if (!npc) return;

    audioEngine.playClick();
    const playerTurn: ChatTurn = {
      id: makeId('pf'),
      speaker: 'player',
      speakerName: pack.protagonistName,
      text: trimmed,
      timestamp: Date.now(),
    };

    gameStore.setState((prev) => ({
      ...prev,
      conversations: {
        ...prev.conversations,
        [npcId]: [...(prev.conversations[npcId] ?? []), playerTurn],
      },
    }));

    const result = await generateFreeDialogueReply(npc, trimmed, gameStore.getState(), pack);

    if (result.marksContradiction) {
      audioEngine.playContradiction();
      eventBus.emit('scene:npcEmotion', { npcId, cue: 'shock' });
    } else if (result.trustDelta >= 10) {
      eventBus.emit('scene:npcEmotion', { npcId, cue: 'trust' });
    }

    const npcTurn: ChatTurn = {
      id: makeId('nf'),
      speaker: npcId,
      speakerName: npc.name,
      text: result.reply,
      innerThought: result.innerThought,
      timestamp: Date.now() + 1,
    };

    gameStore.setState((prev) => {
      const curNpc = prev.npcs[npcId];
      return {
        ...prev,
        divergence: clamp(prev.divergence + result.divergenceDelta),
        canonPressure: clamp(prev.canonPressure - Math.max(0, Math.round(result.divergenceDelta * 0.45))),
        worldFlags: result.setFlag ? { ...prev.worldFlags, ...result.setFlag } : prev.worldFlags,
        mindRead: result.marksContradiction
          ? { ...prev.mindRead, sawContradiction: true }
          : prev.mindRead,
        npcs: {
          ...prev.npcs,
          [npcId]: {
            ...curNpc,
            trust: clamp(curNpc.trust + result.trustDelta),
            suspicion: clamp(curNpc.suspicion + result.suspicionDelta),
          },
        },
        conversations: {
          ...prev.conversations,
          [npcId]: [...(prev.conversations[npcId] ?? []), npcTurn],
        },
        eventLog: [result.narrativeLog, ...prev.eventLog].slice(0, 14),
      };
    });

    runMindReadCheckAndSync();
  },

  applyPresetRewrite(beatId: string, preset: RewritePreset): void {
    const pack = gameStore.getActivePack();
    const beatDef = pack.beats.find((b) => b.id === beatId);
    const state = gameStore.getState();
    if (!beatDef || state.rewritePower <= 0) return;

    // Auto-capture pre-rewrite snapshot so players can branch effortlessly
    gameStore.captureSnapshot(`改写「${beatDef.actTitle}」前`);
    const result = buildPresetRewriteResult(preset, state, pack);
    this.commitRewrite(beatId, result, false);
  },

  async applyCustomRewrite(beatId: string, customText: string): Promise<void> {
    const pack = gameStore.getActivePack();
    const beatDef = pack.beats.find((b) => b.id === beatId);
    const state = gameStore.getState();
    if (!beatDef || !customText.trim() || state.rewritePower <= 0) return;

    gameStore.captureSnapshot(`亲笔改写「${beatDef.actTitle}」前`);
    const result = await executeCustomScriptRewrite(beatDef, customText, state, pack);
    this.commitRewrite(beatId, result, true);
  },

  commitRewrite(
    beatId: string,
    result: {
      rewrittenScript: string;
      tag: string;
      title: string;
      divergenceDelta: number;
      canonPressureDelta: number;
      trustChanges: Partial<Record<NpcId, number>>;
      suspicionChanges: Partial<Record<NpcId, number>>;
      worldFlags: Partial<GameState['worldFlags']>;
      sceneFeedback: string;
    },
    isCustom: boolean
  ): void {
    const pack = gameStore.getActivePack();
    const beatDef = pack.beats.find((b) => b.id === beatId);
    if (!beatDef) return;

    audioEngine.playRewrite();
    eventBus.emit('scene:rewritePulse', { intensity: 1 });

    gameStore.setState((prev) => {
      const nextDivergence = clamp(prev.divergence + result.divergenceDelta);
      const nextPressure = clamp(prev.canonPressure + result.canonPressureDelta);
      const nextNpcs = { ...prev.npcs };

      for (const id of Object.keys(result.trustChanges)) {
        const delta = result.trustChanges[id] ?? 0;
        if (nextNpcs[id]) {
          nextNpcs[id] = { ...nextNpcs[id], trust: clamp(nextNpcs[id].trust + delta) };
        }
      }
      for (const id of Object.keys(result.suspicionChanges)) {
        const delta = result.suspicionChanges[id] ?? 0;
        if (nextNpcs[id]) {
          nextNpcs[id] = { ...nextNpcs[id], suspicion: clamp(nextNpcs[id].suspicion + delta) };
        }
      }

      const nextBeats = {
        ...prev.beats,
        [beatId]: {
          ...prev.beats[beatId],
          revealedRedacted: true,
          rewritten: true,
          rewrittenText: result.rewrittenScript,
          rewriteTag: result.tag,
          rewriteTitle: result.title,
          isCustomRewrite: isCustom,
        },
      };

      const record = {
        beatId,
        actTitle: beatDef.actTitle,
        originalText: beatDef.originalText,
        rewrittenText: result.rewrittenScript,
        tag: result.tag,
        isCustom,
        divergenceAfter: nextDivergence,
      };

      return {
        ...prev,
        divergence: nextDivergence,
        canonPressure: nextPressure,
        rewritePower: Math.max(0, prev.rewritePower - 1),
        currentAct: Math.max(prev.currentAct, Math.min(4, beatDef.actNumber + 1)),
        worldFlags: { ...prev.worldFlags, ...result.worldFlags },
        npcs: nextNpcs,
        beats: nextBeats,
        rewriteHistory: [...prev.rewriteHistory.filter((r) => r.beatId !== beatId), record],
        eventLog: [`【朱砂改命·${result.tag}】${result.sceneFeedback}`, ...prev.eventLog].slice(0, 14),
      };
    });

    runMindReadCheckAndSync();
  },

  finalizeEnding(): void {
    const state = gameStore.getState();
    const pack = gameStore.getActivePack();
    const endingId = pack.resolveEnding
      ? pack.resolveEnding(state)
      : pack.endings[0]?.id ?? 'ending_survivor';

    audioEngine.playEnding();
    gameStore.setState((prev) => ({
      ...prev,
      activeNpcId: null,
      activeClueModalId: null,
      scriptPanelOpen: false,
      snapshotModalOpen: false,
      endingId,
      worldFlags: {
        ...prev.worldFlags,
        mood: endingId === 'ending_canon_loop' ? 'eclipse' : 'triumph',
      },
    }));
    eventBus.emit('scene:focusNpc', { npcId: null });
    eventBus.emit('scene:focusClue', { clueId: null });
    syncSceneState(gameStore.getState());
  },
};
