"use client";

import { useEffect, useMemo, useState } from "react";
import type { Person } from "@/lib/types";
import "./DynamicProfileConstellation.css";

type Node = { person: Person; x: number; y: number; fact: string };
const WORLD_W = 1100;
const WORLD_H = 720;

function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}

export default function DynamicProfileConstellation({ people }: { people: Person[] }) {
  const nodes = useMemo<Node[]>(() => people
    .filter((person) => !person.is_hidden && !person.is_display_only)
    .map((person, index, all) => {
      const seed = hash(person.id || person.full_name);
      // A gently jittered grid keeps every profile visible while avoiding orbital rings.
      const columns = Math.max(3, Math.ceil(Math.sqrt(all.length * 1.65)));
      const rows = Math.max(2, Math.ceil(all.length / columns));
      const col = index % columns;
      const row = Math.floor(index / columns);
      const cellW = 900 / columns;
      const cellH = 540 / rows;
      const fact = (person.history_answers || []).find((answer) => typeof answer === "string" && answer.trim()) || "";
      return {
        person,
        x: 100 + cellW * (col + 0.5) + ((seed % 61) - 30),
        y: 90 + cellH * (row + 0.5) + (((seed >>> 8) % 51) - 25),
        fact: fact.trim(),
      };
    }), [people]);

  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState<"spotlight" | "sweep">("spotlight");
  const [sweepVector, setSweepVector] = useState({ x: 0, y: 0 });
  const [viewport, setViewport] = useState({ width: 600, height: 460 });

  useEffect(() => {
    const pick = Math.floor(Math.random() * Math.max(1, nodes.length));
    setActive(pick);
    setPhase("spotlight");
  }, [nodes.length]);

  useEffect(() => {
    const measure = () => {
      const element = document.querySelector<HTMLElement>(".dynamic-constellation");
      if (element) setViewport({ width: element.clientWidth, height: element.clientHeight });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (nodes.length < 2) return;
    const timer = window.setTimeout(() => {
      if (phase === "spotlight") {
        setSweepVector({ x: (Math.random() - 0.5) * viewport.width * 0.7, y: (Math.random() - 0.5) * viewport.height * 0.55 });
        setPhase("sweep");
      } else {
        setActive((current) => {
          if (nodes.length < 2) return current;
          let next = Math.floor(Math.random() * nodes.length);
          if (next === current) next = (next + 1 + Math.floor(Math.random() * (nodes.length - 1))) % nodes.length;
          return next;
        });
        setSweepVector({ x: 0, y: 0 });
        setPhase("spotlight");
      }
    }, phase === "spotlight" ? 3000 : 1050);
    return () => window.clearTimeout(timer);
  }, [active, phase, nodes.length, viewport.width, viewport.height]);

  const current = nodes[active];
  const scale = phase === "spotlight" ? Math.min(1.12, Math.max(0.82, viewport.width / 690)) : 0.58;
  const translateX = current ? viewport.width / 2 - current.x * scale + sweepVector.x : 0;
  const translateY = current ? viewport.height / 2 - current.y * scale + sweepVector.y : 0;
  const connections = useMemo(() => {
    const pairs: [number, number][] = [];
    nodes.forEach((_, index) => {
      if (index + 1 < nodes.length) pairs.push([index, index + 1]);
      if (index + 3 < nodes.length && hash(nodes[index].person.id) % 3 === 0) pairs.push([index, index + 3]);
      if (index + 5 < nodes.length && hash(nodes[index].person.full_name) % 4 === 0) pairs.push([index, index + 5]);
    });
    return pairs;
  }, [nodes]);

  if (!nodes.length) return <div className="dynamic-constellation" aria-label="Family profile constellation"><div className="constellation-empty">Die familie groei. Voeg profiele by om die familie se stories hier te ontdek.</div></div>;

  return <div className={`dynamic-constellation ${phase === "sweep" ? "is-sweeping" : ""}`} aria-label="Interaktiewe familieprofiel-konstellasie">
    <div className="constellation-world" style={{ transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})` }}>
      <svg className="constellation-lines" viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} aria-hidden="true">
        {connections.map(([a, b]) => <line key={`${a}-${b}`} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y} />)}
      </svg>
      {nodes.map((node, index) => <button type="button" key={node.person.id} className={`constellation-node ${index === active ? "is-active" : ""}`} style={{ left: node.x, top: node.y }} onClick={() => { setActive(index); setPhase("spotlight"); }} aria-label={`Wys ${node.person.full_name}`}>
        <span className="constellation-portrait">{node.person.photo_url ? <img src={node.person.photo_url} alt="" /> : <span>{node.person.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>}</span>
        <span className="constellation-name">{node.person.full_name}</span>
        {node.person.relationship_note && <span className="constellation-role">{node.person.relationship_note}</span>}
      </button>)}
    </div>
    {phase === "spotlight" && current?.fact && <div className="constellation-fact" key={current.person.id}>
      <span className="constellation-fact-label">’N STORIE VAN {current.person.full_name.toLocaleUpperCase()}</span>
      <p>{current.fact}</p>
    </div>}
    <div className="constellation-caption">ELKE PROFIEL. ’N STORIE. ALMAL VERBIND.</div>
  </div>;
}
