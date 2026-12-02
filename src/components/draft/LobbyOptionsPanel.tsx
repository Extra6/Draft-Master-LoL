/**
 * Opciones de la sala de preparación (tipo de escenario y lado) (extraído de App.tsx, sin cambios de comportamiento).
 */
import React from "react";
import type { Side } from "../../types";
import { ChevronRight, Shield, Zap, Shuffle } from "lucide-react";

export interface LobbyOptionsPanelProps {
  selectedFormat: "TOURNAMENT" | "SCENARIO";
  selectedScenarioType: "RANDOM" | "PICK" | "BAN";
  selectedSide: Side | "RANDOM";
  setSelectedScenarioType: (v: "RANDOM" | "PICK" | "BAN") => void;
  setSelectedSide: (v: Side | "RANDOM") => void;
}

export function LobbyOptionsPanel({ selectedFormat, selectedScenarioType, selectedSide, setSelectedScenarioType, setSelectedSide }: LobbyOptionsPanelProps) {
  return (
    <>
                  {selectedFormat === "SCENARIO" ? (
                    <div className="flex flex-col gap-4">
                      <div>
                        <label className="block text-[9px] font-bold uppercase tracking-widest text-lo-gold mb-2">
                          Tipo de Dilema
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => setSelectedScenarioType("RANDOM")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedScenarioType === "RANDOM"
                                ? "border-lo-gold bg-lo-gold/15 shadow-[0_0_15px_rgba(200,170,110,0.2)] ring-1 ring-lo-gold/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-lo-gold">Cualquiera</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Dilema de Pick o Ban</div>
                          </button>
                          <button
                            onClick={() => setSelectedScenarioType("PICK")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedScenarioType === "PICK"
                                ? "border-lo-blue bg-lo-blue/15 shadow-[0_0_15px_rgba(0,163,219,0.2)] ring-1 ring-lo-blue/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#00a3db]">Dilema de Pick</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Prioridad o counterpick</div>
                          </button>
                          <button
                            onClick={() => setSelectedScenarioType("BAN")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedScenarioType === "BAN"
                                ? "border-lo-red bg-lo-red/15 shadow-[0_0_15px_rgba(238,90,90,0.2)] ring-1 ring-lo-red/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#ee5a5a]">Dilema de Ban</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Denegación de amenaza</div>
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/5">
                        <label className="block text-[9px] font-bold uppercase tracking-widest text-lo-gold mb-2">
                          Lado en Escenario
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => setSelectedSide("BLUE")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedSide === "BLUE"
                                ? "border-lo-blue bg-lo-blue/15 shadow-[0_0_15px_rgba(0,163,219,0.2)] ring-1 ring-lo-blue/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#00a3db]">Lado Azul</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Prioridad First Pick</div>
                          </button>
                          <button
                            onClick={() => setSelectedSide("RED")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedSide === "RED"
                                ? "border-lo-red bg-lo-red/15 shadow-[0_0_15px_rgba(238,90,90,0.2)] ring-1 ring-lo-red/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#ee5a5a]">Lado Rojo</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Counterpick R5</div>
                          </button>
                          <button
                            onClick={() => setSelectedSide("RANDOM")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedSide === "RANDOM"
                                ? "border-lo-silver bg-lo-silver/15 shadow-[0_0_15px_rgba(180,180,180,0.2)] ring-1 ring-lo-silver/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-white">Aleatorio</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Sorteo competitivo</div>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      <button
                        onClick={() => setSelectedSide("BLUE")}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                          selectedSide === "BLUE"
                            ? "border-lo-blue bg-lo-blue/10 shadow-[0_0_20px_rgba(0,163,219,0.15)] ring-1 ring-lo-blue/30"
                            : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-xl transition-all ${selectedSide === "BLUE" ? "bg-lo-blue/20 text-lo-blue shadow-[0_0_15px_rgba(0,163,219,0.3)]" : "bg-white/5 text-lo-silver"}`}
                          >
                            <Zap className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                              Lado Azul (First Pick B1)
                            </h4>
                            <span className="text-[9px] font-mono text-lo-silver/60">
                              Prioridad en la primera selección para asegurar el campeón clave.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-lo-silver opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </button>

                      <button
                        onClick={() => setSelectedSide("RED")}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                          selectedSide === "RED"
                            ? "border-lo-red bg-lo-red/10 shadow-[0_0_20px_rgba(238,90,90,0.15)] ring-1 ring-lo-red/30"
                            : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-xl transition-all ${selectedSide === "RED" ? "bg-lo-red/20 text-lo-red shadow-[0_0_15px_rgba(238,90,90,0.3)]" : "bg-white/5 text-lo-silver"}`}
                          >
                            <Shield className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                              Lado Rojo (Counter Pick R5)
                            </h4>
                            <span className="text-[9px] font-mono text-lo-silver/60">
                              Selecciones dobles y la última respuesta táctica en R5.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-lo-silver opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </button>

                      <button
                        onClick={() => setSelectedSide("RANDOM")}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                          selectedSide === "RANDOM"
                            ? "border-lo-silver bg-lo-silver/10 shadow-[0_0_20px_rgba(180,180,180,0.15)] ring-1 ring-lo-silver/30"
                            : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-xl transition-all ${selectedSide === "RANDOM" ? "bg-lo-silver/20 text-lo-white" : "bg-white/5 text-lo-silver"}`}
                          >
                            <Shuffle className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                              Asignación Aleatoria
                            </h4>
                            <span className="text-[9px] font-mono text-lo-silver/60">
                              Asignación aleatoria de lado para equilibrio competitivo.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-lo-silver opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </button>
                    </div>
                  )}
    </>
  );
}
