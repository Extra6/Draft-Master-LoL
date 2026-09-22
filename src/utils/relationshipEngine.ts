/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';

export interface RelationDetails {
  type: 'SYNERGY' | 'COUNTER' | 'NONE';
  intensity: number; // 1-5
  description: string;
}

// Explicit iconic relations - verified pro-play interactions and classical synergy patterns
const EXPLICIT_RELATIONS: Record<string, Record<string, { type: 'SYNERGY' | 'COUNTER'; intensity: number; description: string }>> = {
  Yasuo: {
    Malphite: { type: 'SYNERGY', intensity: 5, description: 'Wombo Combo: Malphite\'s Unstoppable Force (R) knocks up multiple enemies, instantly enabling Yasuo\'s Last Breath (R) to shred them in mid-air.' },
    Alistar: { type: 'SYNERGY', intensity: 5, description: 'Reliable Area Knockups: Alistar\'s low-cooldown Headbutt-Pulverize combo provides repeated knockups to trigger Yasuo\'s Last Breath (R).' },
    Yone: { type: 'SYNERGY', intensity: 4, description: 'Dual Wind Brothers: Yone\'s Fate Sealed (R) and Mortal Steel (Q3) group and knock up targets, offering perfect synergy for Yasuo while sharing dual-crit DPS.' },
    Nautilus: { type: 'SYNERGY', intensity: 4, description: 'Dive Engine: Nautilus\'s passive root, Dredge Line hook, and homing Depth Charge (R) provide multiple distinct airborne knockups for Yasuo.' },
    Vex: { type: 'COUNTER', intensity: 5, description: 'Personal gloom doom: Vex\'s Gloom passive automatically marks Yasuo\'s constant dashing, dealing heavy magic damage and causing a fear interrupt.' },
  },
  Malphite: {
    Yasuo: { type: 'SYNERGY', intensity: 5, description: 'Adrenaline Dive: Unstoppable Force transfers ball/initiator directly to high-priority targets, enabling Yasuo to cast a multi-target Last Breath.' },
    Orianna: { type: 'SYNERGY', intensity: 5, description: 'Perfect "Shockwave Delivery": Malphite carries Orianna\'s Ball directly into the deep enemy backline via Unstoppable Force.' },
    Vayne: { type: 'COUNTER', intensity: 5, description: 'True Damage Shred: Vayne\'s percentage max-health True Damage (Silver Bolts) completely ignores Malphite\'s high armor stack defenses.' },
    Sylas: { type: 'COUNTER', intensity: 5, description: 'Ultimate Hijack: Sylas steals Malphite\'s Unstoppable Force (R), utilizing its massive AP scaling ratios to outperform Malphite.' },
  },
  Orianna: {
    JarvanIV: { type: 'SYNERGY', intensity: 5, description: 'Shockwave Delivery: Jarvan IV flags and drags (E-Q) directly into the enemy team, carrying Orianna\'s Ball smoothly to unleash a perfect Command: Shockwave (R).' },
    Malphite: { type: 'SYNERGY', intensity: 5, description: 'Incredible Ball Carrier: Malphite flies into center lines with Unstoppable Force, placing Orianna\'s Ball perfectly for a devastating Command: Shockwave.' },
    Hecarim: { type: 'SYNERGY', intensity: 4, description: 'High-Speed Entry: Shadow of War dash deploys Orianna\'s Command: Shockwave into enemy backlines.' },
    Vi: { type: 'SYNERGY', intensity: 4, description: 'Point-and-Click Lockdown: Cease and Desist (R) carries Orianna\'s Ball directly on top of the enemy\'s most fed carry.' },
  },
  Sylas: {
    Malphite: { type: 'COUNTER', intensity: 5, description: 'Ultimate Steal: Sylas hijacks Malphite\'s iconic Unstoppable Force (R), casting it with custom high AP scaling ratios to outperform Malphite.' },
    Alistar: { type: 'SYNERGY', intensity: 4, description: 'Double Unbreakable: Sylas steals Alistar\'s crowd-cleansing 75% damage reduction ultimate, becoming an unkillable frontline bruiser.' },
    Gnar: { type: 'COUNTER', intensity: 5, description: 'Steals GNAR! transform ult, granting Sylas a massive, high-scaling AOE stun threat in any bottleneck skirmish.' },
  },
  Lulu: {
    Jinx: { type: 'SYNERGY', intensity: 5, description: 'Hypercarry Companion: Lulu\'s attack speed boosts (Whimsy) and giant Wild Growth (R) health padding let Jinx fire rockets from safety to activate Get Excited! resets.' },
    KogMaw: { type: 'SYNERGY', intensity: 5, description: 'Juggermaw Combo: Lulu provides Kog\'Maw with extreme range safety, massive on-hit extra magic damage, and intense peels to hyper-carry fights.' },
    Vayne: { type: 'SYNERGY', intensity: 4, description: 'Backline Protection: Lulu\'s shields and Wild Growth (R) provide perfect close-quarters survival during Vayne\'s backline tumbles.' },
  },
  Samira: {
    Nautilus: { type: 'SYNERGY', intensity: 5, description: 'Insta-Passive Stacking: Nautilus\'s heavy CC (Dredge Line, Depth Charge) instantly triggers Samira\'s passive dash, letting her stack her S-Rank combo safely.' },
    Alistar: { type: 'SYNERGY', intensity: 5, description: 'AOE Crowd Control: Alistar\'s Pulverize knocks up surrounding targets, enabling Samira to launch her devastating Inferno Trigger (R) blade whirl uninterrupted.' },
    Leona: { type: 'SYNERGY', intensity: 4, description: 'Pristine Solar Lock: Leona\'s triple stun combo guarantees Samira can channel her ultimate without risk of crowd control interrupts.' },
  },
  Vex: {
    Yasuo: { type: 'COUNTER', intensity: 5, description: 'Anti-Dash: Vex\'s Gloom passive automatically marks Yasuo\'s constant dashing, dealing heavy bonus burst damage and causing a fear interrupt.' },
    Katarina: { type: 'COUNTER', intensity: 5, description: 'Channel Disruption: Vex\'s Doom fear passive instantly interrupts Katarina\'s Death Lotus channel, locking her down to be deleted instantly.' },
    Irelia: { type: 'COUNTER', intensity: 4, description: 'Endless Bladesurge Punishment: Irelia\'s continuous low-cooldown dashes trigger Vex\'s Gloom marks and active fear interrupts repeatedly.' },
  },
  Azir: {
    Orianna: { type: 'SYNERGY', intensity: 4, description: 'Zone Control Dominance: Seals off lanes with soldiers and ball positioning, creating an impassable barrier for the enemy.' },
    Gnar: { type: 'SYNERGY', intensity: 4, description: 'Terrain Synergy: Emperor\'s Divide (R) creates custom temporary walls that Gnar can slam enemies against to activate his Mega Gnar stuns.' },
  },
  Caitlyn: {
    Lux: { type: 'SYNERGY', intensity: 5, description: 'Stun-Trap Combos: If Lux lands a Light Binding (Q) snare, Caitlyn instantly places a Yordle Snap Trap (W) beneath them to chain-execute high-speed Headshots.' },
  },
  Xayah: {
    Rakan: { type: 'SYNERGY', intensity: 5, description: 'Lovers\' Leap: Rakan\'s Battle Dance (E) has double jump range to Xayah, and their shared feathers accelerate area control and recall execution.' },
  },
  Ashe: {
    Braum: { type: 'SYNERGY', intensity: 4, description: 'Concussive Blizzard: Ashe\'s long-range slow auto-attacks help Braum stack his Concussive Blows stun passive rapidly from absolute safety.' },
  },
  Kaisa: {
    Nautilus: { type: 'SYNERGY', intensity: 5, description: 'Plasma Accumulation: Nautilus\'s heavy CC hooks and passive auto-stuns instantly write 2 Plasma stacks onto Kai\'Sa, letting her trigger her passive execute.' },
    Alistar: { type: 'SYNERGY', intensity: 5, description: 'Plasma Stack-ups: Alistar\'s headbutts and knockups stack Kai\'Sa\'s passive from safety, creating deep dive opportunities.' },
  },
  Fiora: {
    Malphite: { type: 'COUNTER', intensity: 4, description: 'True Damage Shred: Fiora\'s percentage max-health True Damage (Duelist\'s Dance) completely ignores Malphite\'s high armor stack defenses.' },
    Darius: { type: 'COUNTER', intensity: 4, description: 'Agile Parry: Fiora can easily parry Darius\'s apparent Decimate (Q) or execute (R) using Riposte (W) to trigger stuns.' },
  },
  Jax: {
    Camille: { type: 'COUNTER', intensity: 5, description: 'Counter Strike Shield: Jax\'s Counter Strike (E) completely blocks Camille\'s empowered Precision Protocol (Q2) true damage sweeps.' },
  }
};

/**
 * Evaluates the synergy/counter relationship between Champ A and Champ B.
 * Champ A is the reference unit (e.g. the Banned or Grid candidate).
 * Champ B is the active champion currently selected on the board.
 */
export function evaluateChampionRelation(champA: Champion, champB: Champion): RelationDetails {
  if (!champA || !champB || champA.id === champB.id) {
    return { type: 'NONE', intensity: 0, description: '' };
  }

  // 1. Check explicit iconic database (Direct comparison A -> B)
  if (EXPLICIT_RELATIONS[champA.id]?.[champB.id]) {
    const rel = EXPLICIT_RELATIONS[champA.id][champB.id];
    return {
      type: rel.type,
      intensity: rel.intensity,
      description: rel.description
    };
  }

  // Symmetric check (B -> A)
  if (EXPLICIT_RELATIONS[champB.id]?.[champA.id]) {
    const rel = EXPLICIT_RELATIONS[champB.id][champA.id];
    // Synergy goes both ways! Counter gets inverted.
    if (rel.type === 'SYNERGY') {
      return {
        type: 'SYNERGY',
        intensity: rel.intensity,
        description: rel.description
      };
    } else {
      // If B counters A, and we are evaluating from A's perspective: A is countered by B
      return {
        type: 'COUNTER',
        intensity: rel.intensity,
        description: `${champB.name} represents a major counter to ${champA.name}: ${rel.description}`
      };
    }
  }

  // 2. Class/Tag Heuristic-based Relationship mapping (Dynamic Fallback)
  const tagsA = champA.tags || [];
  const tagsB = champB.tags || [];

  const isTankA = tagsA.includes('Tank');
  const isTankB = tagsB.includes('Tank');
  const isSupportA = tagsA.includes('Support');
  const isSupportB = tagsB.includes('Support');
  const isMarksmanA = tagsA.includes('Marksman');
  const isMarksmanB = tagsB.includes('Marksman');
  const isAssassinA = tagsA.includes('Assassin');
  const isAssassinB = tagsB.includes('Assassin');
  const isMageA = tagsA.includes('Mage');
  const isMageB = tagsB.includes('Mage');
  const isFighterA = tagsA.includes('Fighter');
  const isFighterB = tagsB.includes('Fighter');

  // Support / Marksman Duos (Synergy)
  if ((isSupportA && isMarksmanB) || (isMarksmanA && isSupportB)) {
    return {
      type: 'SYNERGY',
      intensity: 3,
      description: 'Classic Bottom-Lane Duo layout: optimized for lane pressure, backline protection, and sustained damage scaling.'
    };
  }

  // Tank/CC Frontline & Marksman Hypercarries (Synergy)
  if ((isTankA && isMarksmanB) || (isMarksmanA && isTankB)) {
    return {
      type: 'SYNERGY',
      intensity: 3,
      description: 'Front-to-Back Teamfight Core: Frontline provides solid peel and engage, enabling the Marksman to deal DPS safely.'
    };
  }

  // Assassin vs Marksman (Counter)
  if (isAssassinA && isMarksmanB) {
    return {
      type: 'COUNTER',
      intensity: 4,
      description: `Infiltration Threat: ${champA.name} bypasses frontlines easily to burst down squishy Marksman ${champB.name}.`
    };
  }
  if (isMarksmanA && isAssassinB) {
    return {
      type: 'COUNTER',
      intensity: 4,
      description: `Critical Assassination: ${champB.name} represents a fatal threat to ${champA.name} with massive burst damage and gap-closers.`
    };
  }

  // Tank vs Assassin (Counter)
  if (isTankA && isAssassinB) {
    return {
      type: 'COUNTER',
      intensity: 3,
      description: `Peel Shutdown: ${champA.name}'s durable health pools, active shields, and crowd control prevent ${champB.name} from executing squishy teammates.`
    };
  }

  // Marksman vs Tank (Counter)
  if (isMarksmanA && isTankB && (champA.id === 'Vayne' || champA.id === 'Kaisa' || champA.id === 'Caitlyn')) {
    return {
      type: 'COUNTER',
      intensity: 4,
      description: `Tank Shredding: ${champA.name} possesses armor shred or percent-health true damage, effortlessly melting tanky targets like ${champB.name}.`
    };
  }

  // Engage Combo: Tank / Fighter with Assassin (Synergy)
  if ((isTankA || isFighterA) && isAssassinB) {
    return {
      type: 'SYNERGY',
      intensity: 3,
      description: 'Chaotic Skirmishing: Frontline disruption creates ideal chaotic environments for Assassins to harvest isolated low-health resets.'
    };
  }

  // Wombos: Mage & Tank (Synergy)
  if (isMageA && isTankB) {
    return {
      type: 'SYNERGY',
      intensity: 3,
      description: 'Zone Control Core: Solid frontline crowd control locks down targets, allowing Mages to hit key area-of-effect skillshots easily.'
    };
  }

  // Armor shred / Physical overload: Fighter & Marksman (Synergy)
  if (isFighterA && isMarksmanB) {
    return {
      type: 'SYNERGY',
      intensity: 3,
      description: 'Physical Threat Overload: Frontline fighter shreds armor and absorbs pressure, letting the Marksman clean up the skirmish.'
    };
  }

  return { type: 'NONE', intensity: 0, description: '' };
}

/**
 * Calculates current active picks for both sides.
 */
export function getActivePickIds(draft: any): { blue: string[]; red: string[]; all: string[] } {
  if (!draft) return { blue: [], red: [], all: [] };
  const blue = (draft.bluePicks || []).map((p: any) => p?.championId).filter(Boolean) as string[];
  const red = (draft.redPicks || []).map((p: any) => p?.championId).filter(Boolean) as string[];
  return {
    blue,
    red,
    all: [...blue, ...red]
  };
}
