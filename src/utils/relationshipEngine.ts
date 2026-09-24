/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';
import { evaluateDynamicKitRelation } from './dynamicKitAnalysis';

export type RelationCategory = 'MATCHUP' | 'SYNERGY' | 'THREAT' | 'WIN_CONDITION' | 'NONE';

export interface RelationDetails {
  type: 'SYNERGY' | 'COUNTER' | 'NONE';
  category: RelationCategory;
  intensity: number; // 1-5
  description: string;
  advantagedChampId?: string; // Champion ID holding the edge for MATCHUP and THREAT
}

export interface WinConditionDefinition {
  side: 'BLUE' | 'RED';
  title: string;
  description: string;
  keyChampions: string[];
}

interface ExplicitRelationEntry {
  category: 'MATCHUP' | 'SYNERGY' | 'THREAT';
  advantagedChampId?: string;
  intensity: number;
  description: string;
}

// Canonical database of verified, kit-specific competitive interactions
const VERIFIED_RELATIONS: Record<string, Record<string, ExplicitRelationEntry>> = {
  Fiora: {
    Malphite: {
      category: 'MATCHUP',
      advantagedChampId: 'Fiora',
      intensity: 4,
      description: 'Fiora genera una condición favorable de side lane contra Malphite: el daño verdadero porcentual (Duelist\'s Dance) ignora la acumulación de armadura y Riposte puede neutralizar el control de masas.'
    },
    Darius: {
      category: 'MATCHUP',
      advantagedChampId: 'Fiora',
      intensity: 4,
      description: 'Fiora mantiene un matchup favorable de intercambios: Riposte (W) permite mitigar el golpe de Decimate (Q) o el agarre de Darius, asegurando ventajas en duelos prolongados.'
    }
  },
  Jax: {
    Camille: {
      category: 'MATCHUP',
      advantagedChampId: 'Jax',
      intensity: 5,
      description: 'Jax tiene una ventaja directa en intercambios: Counter Strike (E) bloquea por completo el barrido de daño verdadero de Precision Protocol (Q2) de Camille.'
    },
    Fiora: {
      category: 'MATCHUP',
      advantagedChampId: 'Jax',
      intensity: 4,
      description: 'Counter Strike (E) de Jax mitiga los golpes de puntos vitales de Fiora y condiciona el uso de su Riposte, inclinando los intercambios a favor de Jax.'
    }
  },
  Vex: {
    Yasuo: {
      category: 'MATCHUP',
      advantagedChampId: 'Vex',
      intensity: 5,
      description: 'Vex castiga de forma natural la movilidad de Yasuo: su pasiva de Penumbra marca los constantes desplazamientos con daño mágico adicional y temor que frena su ritmo.'
    },
    Irelia: {
      category: 'MATCHUP',
      advantagedChampId: 'Vex',
      intensity: 4,
      description: 'La movilidad de Irelia con Bladesurge (Q) activa continuamente la pasiva de Vex, provocando interrupciones por temor en sus cadenas de ataques.'
    },
    Katarina: {
      category: 'MATCHUP',
      advantagedChampId: 'Vex',
      intensity: 5,
      description: 'El temor pasivo de Vex interrumpe de inmediato la canalización de Death Lotus (R) de Katarina, neutralizando su principal ventana de daño grupal.'
    }
  },
  Sylas: {
    Malphite: {
      category: 'THREAT',
      advantagedChampId: 'Sylas',
      intensity: 5,
      description: 'Sylas convierte la mayor herramienta de Malphite en su contra al robar Unstoppable Force (R) y ejecutarla con altos escalados de AP, superando el impacto de Malphite en peleas.'
    },
    Alistar: {
      category: 'THREAT',
      advantagedChampId: 'Sylas',
      intensity: 4,
      description: 'Sylas puede robar Unbreakable Will de Alistar, obteniendo limpieza de control y 75% de reducción de daño para resistir prolongadamente en primera línea.'
    },
    Gnar: {
      category: 'THREAT',
      advantagedChampId: 'Sylas',
      intensity: 4,
      description: 'Sylas puede robar la definitiva de Mega Gnar y ejecutar aturdimientos masivos contra muros en zonas de objetivos neutrales.'
    },
    Vi: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Sinergia de iniciación focalizada: Cease and Desist (R) de Vi proporciona un derribo aéreo garantizado punto por punto, permitiendo que Sylas encadene sus cadenas (E2) y descargue su daño sin margen de fallo.'
    }
  },
  Vi: {
    Sylas: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Sinergia de iniciación focalizada: Cease and Desist (R) de Vi proporciona un derribo aéreo garantizado punto por punto, permitiendo que Sylas encadene sus cadenas (E2) y descargue su daño sin margen de fallo.'
    },
    Yunara: {
      category: 'THREAT',
      advantagedChampId: 'Vi',
      intensity: 4,
      description: 'Vi representa una amenaza de iniciación directa contra Yunara con Cease and Desist (R) para sobrepasar la línea frontal y fijar a un tirador sin movilidad defensiva.'
    },
    Jinx: {
      category: 'THREAT',
      advantagedChampId: 'Vi',
      intensity: 4,
      description: 'Iniciación directa sobre hipercarry inmóvil: Cease and Desist (R) de Vi neutraliza a Jinx sin permitirle utilizar sus trampas ni distanciarse antes de ser alcanzada.'
    },
    Aphelios: {
      category: 'THREAT',
      advantagedChampId: 'Vi',
      intensity: 4,
      description: 'Iniciación focalizada: Vi supera el rango de Aphelios con su definitiva imparable, forzando recursos defensivos inmediatos de su equipo de apoyo.'
    },
    Varus: {
      category: 'THREAT',
      advantagedChampId: 'Vi',
      intensity: 4,
      description: 'Amenaza de bloqueo: La inmunidad al CC durante la definitiva de Vi ignora Chains of Corruption de Varus y asegura el derribo aéreo sobre el tirador.'
    },
    Orianna: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Iniciación con portador de esfera: Cease and Desist (R) de Vi transporta la esfera de Orianna directo al objetivo de mayor prioridad para un Command: Shockwave garantizado.'
    }
  },
  Yasuo: {
    Malphite: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Sinergia de derribo masivo: Unstoppable Force (R) de Malphite derriba en área a la formación enemiga, habilitando a Yasuo para ejecutar Last Breath (R) de manera inmediata.'
    },
    Alistar: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Iniciación continua: El combo Headbutt-Pulverize de Alistar proporciona derribos aéreos de bajo enfriamiento que habilitan la definitiva de Yasuo.'
    },
    Yone: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Sinergia de hermanos del viento: Fate Sealed (R) y Mortal Steel (Q3) de Yone agrupan y derriban objetivos para Yasuo, compartiendo presión de daño crítico.'
    },
    Nautilus: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Cadena de derribos: Depth Charge (R) y Dredge Line de Nautilus ofrecen derribos dirigidos que aseguran la activación de Last Breath para Yasuo.'
    }
  },
  Malphite: {
    Orianna: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Portador de esfera de alto impacto: Malphite entra con Unstoppable Force portando la esfera de Orianna para colocar Command: Shockwave en el núcleo del equipo rival.'
    },
    Vayne: {
      category: 'MATCHUP',
      advantagedChampId: 'Vayne',
      intensity: 4,
      description: 'Vayne posee daño verdadero porcentual (Silver Bolts) que desgasta de forma efectiva la acumulación de armadura de Malphite en combates extendidos.'
    }
  },
  Orianna: {
    JarvanIV: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Entrega de esfera en área: Jarvan IV se desliza con E-Q y encierra con Cataclysm portando la esfera de Orianna para un Command: Shockwave coordinado.'
    },
    Hecarim: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Iniciación veloz: Onslaught of Shadows de Hecarim dispersa a la línea trasera enemiga transportando la esfera de Orianna para un impacto en área.'
    }
  },
  Lulu: {
    Jinx: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Habilitación de hipercarry: Los aumentos de velocidad de ataque (Whimsy) y la vida adicional de Wild Growth (R) protegen a Jinx para que active su pasiva Get Excited!.'
    },
    KogMaw: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Protección y daño al impacto: Lulu proporciona escudos constantes y daño mágico al impacto a Kog\'Maw para desgastar formaciones rivales desde rango seguro.'
    },
    Vayne: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Protección de tirador de corto alcance: Wild Growth y escudos de Lulu garantizan supervivencia en escaramuzas cerradas para Vayne.'
    }
  },
  Samira: {
    Nautilus: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Acumulación rápida de pasiva: El control de masas de Nautilus activa el desplazamiento pasivo de Samira y facilita alcanzar el rango S para Inferno Trigger.'
    },
    Alistar: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Iniciación en área: Pulverize de Alistar derriba a objetivos agrupados, abriendo una ventana segura para que Samira canalice Inferno Trigger.'
    },
    Leona: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Cadena de aturdimientos solares: La triple inmovilización de Leona asegura que Samira pueda ejecutar su combo sin interrupciones tempranas.'
    },
    Rell: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Atracción magnética masiva: Magnet Storm de Rell agrupa y aturde a los rivales, creando la disposición ideal para la definitiva en área de Samira.'
    }
  },
  Lucian: {
    Nami: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Sinergia de ráfaga en fase de líneas: Tidecaller\'s Blessing de Nami se aplica de forma instantánea con el doble disparo de Lucian, generando una presión letal temprana.'
    }
  },
  Xayah: {
    Rakan: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Sinergia de dúo coordinado: Rakan posee mayor rango de salto con Battle Dance hacia Xayah, y sus entradas con Grand Entrance facilitan alinear plumas para Bladecaller.'
    }
  },
  Caitlyn: {
    Lux: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Cadena de inmovilizaciones a distancia: Light Binding de Lux asegura la colocación de trampas (Snap Trap) de Caitlyn para disparos a la cabeza garantizados.'
    },
    Morgana: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Cadena de trampas: La larga duración de Dark Binding permite encadenar trampas de Caitlyn y ejercer fuerte asedio bajo torre.'
    }
  },
  Ashe: {
    Braum: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Acumulación segura de aturdimiento: Los ataques con ralentización de Ashe facilitan aplicar y detonar las acumulaciones de Concussive Blows de Braum desde distancia segura.'
    }
  },
  Kaisa: {
    Nautilus: {
      category: 'SYNERGY',
      intensity: 5,
      description: 'Carga inmediata de plasma: Cada inmovilización de Nautilus añade acumulaciones automáticas de plasma a Kai\'Sa, acelerando la detonación de daño porcentual.'
    },
    Alistar: {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Facilitación de plasma y seguimiento: Los derribos de Alistar acumulan plasma y crean ventanas para que Kai\'Sa se desplace con Killer Instinct (R).'
    }
  },
  Poppy: {
    Riven: {
      category: 'MATCHUP',
      advantagedChampId: 'Poppy',
      intensity: 4,
      description: 'Interrupción de movilidad: Steadfast Presence (W) de Poppy bloquea los saltos de Broken Wings (Q) y desplazamientos de Riven, neutralizando sus cadenas de daño.'
    },
    JarvanIV: {
      category: 'THREAT',
      advantagedChampId: 'Poppy',
      intensity: 4,
      description: 'Negación de iniciación: Poppy detiene el desplazamiento del combo bandera-dragón (E-Q) de Jarvan IV con su presencia inquebrantable, frenando la iniciación rival.'
    },
    LeeSin: {
      category: 'THREAT',
      advantagedChampId: 'Poppy',
      intensity: 4,
      description: 'Bloqueo de zambullidas: Steadfast Presence detiene la segunda activación de Resonating Strike de Lee Sin al intentar alcanzar a objetivos aliados.'
    }
  },
  Renekton: {
    Yasuo: {
      category: 'MATCHUP',
      advantagedChampId: 'Renekton',
      intensity: 4,
      description: 'Ventaja en intercambios cortos: El aturdimiento con clic directo de Ruthless Predator (W) de Renekton frena la movilidad de Yasuo y gana intercambios tempranos.'
    }
  }
};

/**
 * Returns the verified relationship between two champions symmetrically.
 * Always produces a single, non-contradictory verdict.
 */
export function getPairRelation(champA: Champion, champB: Champion): RelationDetails {
  if (!champA || !champB || champA.id === champB.id) {
    return { type: 'NONE', category: 'NONE', intensity: 0, description: '' };
  }

  // 1. Direct registry lookup (A -> B)
  if (VERIFIED_RELATIONS[champA.id]?.[champB.id]) {
    const rel = VERIFIED_RELATIONS[champA.id][champB.id];
    return {
      type: rel.category === 'SYNERGY' ? 'SYNERGY' : 'COUNTER',
      category: rel.category,
      intensity: rel.intensity,
      description: rel.description,
      advantagedChampId: rel.advantagedChampId
    };
  }

  // 2. Symmetric registry lookup (B -> A)
  if (VERIFIED_RELATIONS[champB.id]?.[champA.id]) {
    const rel = VERIFIED_RELATIONS[champB.id][champA.id];
    return {
      type: rel.category === 'SYNERGY' ? 'SYNERGY' : 'COUNTER',
      category: rel.category,
      intensity: rel.intensity,
      description: rel.description,
      advantagedChampId: rel.advantagedChampId
    };
  }

  // 3. Dynamic Kit & Mechanics Analysis Engine (analyzes specific kit interactions without generic boilerplate)
  const dynamicRel = evaluateDynamicKitRelation(champA, champB);
  if (dynamicRel && dynamicRel.category !== 'NONE') {
    return dynamicRel;
  }

  // 4. Return NONE strictly when no genuine mechanical interaction exists
  return { type: 'NONE', category: 'NONE', intensity: 0, description: '' };
}

/**
 * Evaluates the synergy/counter relationship from the perspective of champA.
 * Preserves backwards compatibility while guaranteeing matchup consistency.
 * Champ A is the reference unit (e.g., candidate pick or banned champion).
 * Champ B is the active target on the board.
 */
export function evaluateChampionRelation(champA: Champion, champB: Champion): RelationDetails {
  const pairRel = getPairRelation(champA, champB);
  if (pairRel.category === 'NONE') {
    return pairRel;
  }

  if (pairRel.category === 'SYNERGY') {
    return pairRel;
  }

  // For MATCHUP or THREAT: check who holds the advantage
  if (pairRel.advantagedChampId) {
    if (pairRel.advantagedChampId.toLowerCase() === champA.id.toLowerCase()) {
      // Champ A holds the advantage over Champ B
      return {
        type: 'COUNTER',
        category: pairRel.category,
        intensity: pairRel.intensity,
        description: pairRel.description,
        advantagedChampId: champA.id
      };
    } else {
      // Champ B holds the advantage over Champ A -> Champ A does NOT counter Champ B
      return {
        type: 'NONE',
        category: pairRel.category,
        intensity: pairRel.intensity,
        description: pairRel.description,
        advantagedChampId: pairRel.advantagedChampId
      };
    }
  }

  return pairRel;
}

/**
 * Analyzes composition patterns to extract high-level team win conditions.
 */
export function detectTeamWinConditions(
  blueChamps: Champion[],
  redChamps: Champion[]
): WinConditionDefinition[] {
  const conditions: WinConditionDefinition[] = [];

  const checkTeam = (champs: Champion[], side: 'BLUE' | 'RED') => {
    const ids = new Set(champs.map(c => c.id));

    // 1. Side Lane Split-Push Condition (Fiora / Camille / Jax + Skirmishers)
    const hasSplitPusher = champs.some(c => ['Fiora', 'Camille', 'Jax', 'Tryndamere'].includes(c.id));
    const hasSkirmishCore = champs.some(c => ['Vi', 'Sylas', 'Ahri', 'XinZhao', 'LeeSin'].includes(c.id));
    if (hasSplitPusher) {
      const splitChamp = champs.find(c => ['Fiora', 'Camille', 'Jax', 'Tryndamere'].includes(c.id))!;
      const skirmishChamps = champs.filter(c => ['Vi', 'Sylas', 'Ahri', 'XinZhao', 'LeeSin'].includes(c.id));
      const keyChamps = [splitChamp.id, ...skirmishChamps.map(c => c.id)].slice(0, 3);
      conditions.push({
        side,
        title: `Presión de Side Lane (${splitChamp.name})`,
        description: `${splitChamp.name} crea una condición favorable de avance lateral continuo; el equipo debe asegurar visión en río y disputar objetivos neutrales para evitar que el rival fuerce peleas 5v5 antes de que la presión lateral desorganice sus líneas.`,
        keyChampions: keyChamps
      });
    }

    // 2. Area Hard Engage / Wombo Combo (Malphite, Jarvan, Amumu + Orianna, Yasuo, Miss Fortune)
    const hasInitiator = champs.some(c => ['Malphite', 'JarvanIV', 'Amumu', 'Nautilus', 'Rell', 'Leona'].includes(c.id));
    const hasAoeFollowup = champs.some(c => ['Orianna', 'Yasuo', 'MissFortune', 'Samira', 'Rumble'].includes(c.id));
    if (hasInitiator && hasAoeFollowup) {
      const initChamp = champs.find(c => ['Malphite', 'JarvanIV', 'Amumu', 'Nautilus', 'Rell', 'Leona'].includes(c.id))!;
      const aoeChamp = champs.find(c => ['Orianna', 'Yasuo', 'MissFortune', 'Samira', 'Rumble'].includes(c.id))!;
      conditions.push({
        side,
        title: 'Iniciación Frontal Coordinada (Wombo Combo)',
        description: `Buscar peleas agrupadas en cuellos de botella de río mediante la iniciación de ${initChamp.name} coordinada con el impacto en área de ${aoeChamp.name} antes de que el rival pueda dispersarse.`,
        keyChampions: [initChamp.id, aoeChamp.id]
      });
    }

    // 3. Protect the Hypercarry (Lulu/Braum/Janna/Milivo + Jinx/KogMaw/Vayne/Zeri)
    const hasPeeler = champs.some(c => ['Lulu', 'Braum', 'Janna', 'Milio', 'Thresh'].includes(c.id));
    const hasCarry = champs.some(c => ['Jinx', 'KogMaw', 'Vayne', 'Zeri', 'Aphelios'].includes(c.id));
    if (hasPeeler && hasCarry) {
      const peeler = champs.find(c => ['Lulu', 'Braum', 'Janna', 'Milio', 'Thresh'].includes(c.id))!;
      const carry = champs.find(c => ['Jinx', 'KogMaw', 'Vayne', 'Zeri', 'Aphelios'].includes(c.id))!;
      conditions.push({
        side,
        title: `Protección de Hipercarry (${carry.name})`,
        description: `Mantener una formación frontal defensiva con ${peeler.name} absorbiendo la presión enemiga, permitiendo que ${carry.name} alcance sus picos de daño sostenido en peleas front-to-back.`,
        keyChampions: [peeler.id, carry.id]
      });
    }

    // 4. Targeted Pick & Dive (Vi, Lissandra, Nautilus + Assassins/Divers)
    const hasPointClickLockdown = champs.some(c => ['Vi', 'Lissandra', 'Nautilus', 'Skarner'].includes(c.id));
    const hasBurstDiver = champs.some(c => ['Sylas', 'Ahri', 'Akali', 'Yone', 'KhaZix'].includes(c.id));
    if (hasPointClickLockdown && hasBurstDiver && !conditions.some(c => c.side === side && c.title.includes('Side Lane'))) {
      const lock = champs.find(c => ['Vi', 'Lissandra', 'Nautilus', 'Skarner'].includes(c.id))!;
      const diver = champs.find(c => ['Sylas', 'Ahri', 'Akali', 'Yone', 'KhaZix'].includes(c.id))!;
      conditions.push({
        side,
        title: 'Caza Focalizada y Control de Visión',
        description: `Aislar y neutralizar objetivos prioritarios mediante el control punto por punto de ${lock.name} junto al daño de seguimiento de ${diver.name} antes de que comience una pelea grupal.`,
        keyChampions: [lock.id, diver.id]
      });
    }
  };

  checkTeam(blueChamps, 'BLUE');
  checkTeam(redChamps, 'RED');

  return conditions;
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

