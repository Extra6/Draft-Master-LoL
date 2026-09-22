import { evaluateDraft } from '../server/geminiService';
import { Champion, DraftState, Role } from '../src/types';

const makeChamp = (id: string, name: string): Champion => ({
  id,
  name,
  title: '',
  tags: [],
  image: `${id}.png`
});

const allChamps: Champion[] = [
  makeChamp('Renekton', 'Renekton'),
  makeChamp('Yasuo', 'Yasuo'),
  makeChamp('Quinn', 'Quinn'),
  makeChamp('Fiora', 'Fiora'),
  makeChamp('Camille', 'Camille'),
  makeChamp('Malphite', 'Malphite'),
  makeChamp('Braum', 'Braum'),
  makeChamp('Caitlyn', 'Caitlyn'),
  makeChamp('Lulu', 'Lulu'),
  makeChamp('Diana', 'Diana'),
  makeChamp('Alistar', 'Alistar'),
  makeChamp('KaiSa', 'KaiSa'),
  makeChamp('Sion', 'Sion'),
  makeChamp('Viktor', 'Viktor'),
  makeChamp('Sejuani', 'Sejuani'),
  makeChamp('Orianna', 'Orianna'),
  makeChamp('Jinx', 'Jinx'),
  makeChamp('Thresh', 'Thresh'),
  makeChamp('LeeSin', 'Lee Sin'),
  makeChamp('Syndra', 'Syndra'),
  makeChamp('Nautilus', 'Nautilus'),
  makeChamp('JarvanIV', 'Jarvan IV'),
  makeChamp('Ahri', 'Ahri'),
  makeChamp('Ezreal', 'Ezreal'),
  makeChamp('Karma', 'Karma'),
  makeChamp('XinZhao', 'Xin Zhao'),
  makeChamp('Leona', 'Leona'),
  makeChamp('Aatrox', 'Aatrox')
];

interface DraftCase {
  id: string;
  name: string;
  selectedChamp: string;
  role: Role;
  state: DraftState;
}

const drafts: DraftCase[] = [
  // 1. TOP Matchup Claramente Favorable (Renekton vs Yasuo TOP)
  {
    id: 'draft1_top_favorable',
    name: 'Draft 1: Renekton TOP vs Yasuo TOP (Favorable)',
    selectedChamp: 'Renekton',
    role: 'TOP',
    state: {
      bluePicks: [
        { championId: 'Renekton', role: 'TOP', isAssigned: true },
        { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
        { championId: 'Orianna', role: 'MID', isAssigned: true },
        { championId: 'Jinx', role: 'ADC', isAssigned: true },
        { championId: 'Thresh', role: 'SUPPORT', isAssigned: true }
      ],
      redPicks: [
        { championId: 'Yasuo', role: 'TOP', isAssigned: true },
        { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
        { championId: 'Syndra', role: 'MID', isAssigned: true },
        { championId: 'Caitlyn', role: 'ADC', isAssigned: true },
        { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true }
      ],
      blueBans: ['Aatrox', 'Camille'],
      redBans: ['Jax', 'Fiora'],
      turnIndex: 9,
      playerSide: 'BLUE'
    }
  },
  // 2. TOP Matchup Claramente Desfavorable (Renekton vs Quinn TOP)
  {
    id: 'draft2_top_unfavorable',
    name: 'Draft 2: Renekton TOP vs Quinn TOP (Desfavorable)',
    selectedChamp: 'Renekton',
    role: 'TOP',
    state: {
      bluePicks: [
        { championId: 'Renekton', role: 'TOP', isAssigned: true },
        { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
        { championId: 'Orianna', role: 'MID', isAssigned: true },
        { championId: 'Jinx', role: 'ADC', isAssigned: true },
        { championId: 'Thresh', role: 'SUPPORT', isAssigned: true }
      ],
      redPicks: [
        { championId: 'Quinn', role: 'TOP', isAssigned: true },
        { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
        { championId: 'Syndra', role: 'MID', isAssigned: true },
        { championId: 'Caitlyn', role: 'ADC', isAssigned: true },
        { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true }
      ],
      blueBans: ['Aatrox', 'Camille'],
      redBans: ['Jax', 'Fiora'],
      turnIndex: 9,
      playerSide: 'BLUE'
    }
  },
  // 3. TOP Matchup Parejo / Skill Matchup (Fiora vs Camille TOP)
  {
    id: 'draft3_top_even',
    name: 'Draft 3: Fiora TOP vs Camille TOP (Skill Matchup)',
    selectedChamp: 'Fiora',
    role: 'TOP',
    state: {
      bluePicks: [
        { championId: 'Fiora', role: 'TOP', isAssigned: true },
        { championId: 'JarvanIV', role: 'JUNGLE', isAssigned: true },
        { championId: 'Ahri', role: 'MID', isAssigned: true },
        { championId: 'Ezreal', role: 'ADC', isAssigned: true },
        { championId: 'Karma', role: 'SUPPORT', isAssigned: true }
      ],
      redPicks: [
        { championId: 'Camille', role: 'TOP', isAssigned: true },
        { championId: 'XinZhao', role: 'JUNGLE', isAssigned: true },
        { championId: 'Syndra', role: 'MID', isAssigned: true },
        { championId: 'KaiSa', role: 'ADC', isAssigned: true },
        { championId: 'Leona', role: 'SUPPORT', isAssigned: true }
      ],
      blueBans: ['Renekton', 'Jax'],
      redBans: ['Aatrox', 'Malphite'],
      turnIndex: 9,
      playerSide: 'BLUE'
    }
  },
  // 4. Caso Off-Role Extremo (Malphite ADC con Braum vs Caitlyn con Lulu)
  {
    id: 'draft4_offrole_malphite_adc',
    name: 'Draft 4: Malphite ADC + Braum vs Caitlyn + Lulu (Off-Role)',
    selectedChamp: 'Malphite',
    role: 'ADC',
    state: {
      bluePicks: [
        { championId: 'Camille', role: 'TOP', isAssigned: true },
        { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
        { championId: 'Yasuo', role: 'MID', isAssigned: true },
        { championId: 'Malphite', role: 'ADC', isAssigned: true },
        { championId: 'Braum', role: 'SUPPORT', isAssigned: true }
      ],
      redPicks: [
        { championId: 'Aatrox', role: 'TOP', isAssigned: true },
        { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
        { championId: 'Ahri', role: 'MID', isAssigned: true },
        { championId: 'Caitlyn', role: 'ADC', isAssigned: true },
        { championId: 'Lulu', role: 'SUPPORT', isAssigned: true }
      ],
      blueBans: ['Jinx', 'Ezreal'],
      redBans: ['Orianna', 'Renekton'],
      turnIndex: 9,
      playerSide: 'BLUE'
    }
  },
  // 5. Sinergias de Composición Claras (Yasuo MID con Wombo Combo Knockups)
  {
    id: 'draft5_wombo_synergy',
    name: 'Draft 5: Yasuo MID con Knockups (Malphite/Diana/Alistar)',
    selectedChamp: 'Yasuo',
    role: 'MID',
    state: {
      bluePicks: [
        { championId: 'Malphite', role: 'TOP', isAssigned: true },
        { championId: 'Diana', role: 'JUNGLE', isAssigned: true },
        { championId: 'Yasuo', role: 'MID', isAssigned: true },
        { championId: 'KaiSa', role: 'ADC', isAssigned: true },
        { championId: 'Alistar', role: 'SUPPORT', isAssigned: true }
      ],
      redPicks: [
        { championId: 'Sion', role: 'TOP', isAssigned: true },
        { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
        { championId: 'Viktor', role: 'MID', isAssigned: true },
        { championId: 'Jinx', role: 'ADC', isAssigned: true },
        { championId: 'Braum', role: 'SUPPORT', isAssigned: true }
      ],
      blueBans: ['Renekton', 'Syndra'],
      redBans: ['Jax', 'Ahri'],
      turnIndex: 9,
      playerSide: 'BLUE'
    }
  }
];

async function run() {
  const draftIdx = parseInt(process.argv[2] || '0', 10);
  const repIdx = parseInt(process.argv[3] || '0', 10);

  const selectedDraft = drafts[draftIdx];
  if (!selectedDraft) {
    console.error(JSON.stringify({ error: `Draft index ${draftIdx} not found` }));
    process.exit(1);
  }

  try {
    const res = await evaluateDraft(
      selectedDraft.state,
      selectedDraft.selectedChamp,
      selectedDraft.role,
      '', // empty goal, exactly identical across all 10 reps
      allChamps
    );

    const output = {
      draftId: selectedDraft.id,
      draftName: selectedDraft.name,
      repIndex: repIdx,
      laneValue: res.laneValue,
      compositionValue: res.compositionValue,
      overallValue: res.overallValue,
      score: res.score,
      isUnavailable: res.isUnavailable || false
    };

    console.log('RESULT_JSON_START' + JSON.stringify(output) + 'RESULT_JSON_END');
  } catch (err: any) {
    console.error('ERROR_JSON_START' + JSON.stringify({ error: err.message || String(err) }) + 'ERROR_JSON_END');
    process.exit(1);
  }
}

run();
