"use client";

import { useCallback, useRef, useState } from "react";
import { useGameStore } from "@/store/gameStore";
import CountryPolygon from "./CountryPolygon";
import MapControls from "./MapControls";
import ArmyMarker from "@/components/army/ArmyMarker";
import { getOccupier, getVisibleArmies } from "@/lib/game-engine/combat";
import { getRelation } from "@/lib/game-engine/diplomacy";

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 800;
const MIN_ZOOM = 1;
// Real-map polygons make small countries (Luxembourg ~9px) need deep zoom
const MAX_ZOOM = 16;

interface View {
  x: number;
  y: number;
  zoom: number;
}

const INITIAL_VIEW: View = { x: 0, y: 0, zoom: 1 };

function clampView(view: View): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom));
  const w = MAP_WIDTH / zoom;
  const h = MAP_HEIGHT / zoom;
  return {
    zoom,
    x: Math.min(MAP_WIDTH - w, Math.max(0, view.x)),
    y: Math.min(MAP_HEIGHT - h, Math.max(0, view.y)),
  };
}

export default function GameMap() {
  const countries = useGameStore((s) => s.countries);
  const occupationPoints = useGameStore((s) => s.occupationPoints);
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const selectCountry = useGameStore((s) => s.selectCountry);
  const armies = useGameStore((s) => s.armies);
  const selectedArmyId = useGameStore((s) => s.selectedArmyId);
  const selectArmy = useGameStore((s) => s.selectArmy);
  const setArmyTarget = useGameStore((s) => s.setArmyTarget);
  const relations = useGameStore((s) => s.relations);

  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>(INITIAL_VIEW);
  const dragRef = useRef<{ startX: number; startY: number; view: View } | null>(
    null
  );
  // True while the last pointer interaction was a drag, so the click that
  // fires on pointer-up doesn't change the selection.
  const movedRef = useRef(false);
  // Active pointers, for pinch-zoom on touch screens.
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; view: View } | null>(null);
  // "touch" taps issue move orders for the selected army (no right-click).
  const lastPointerTypeRef = useRef("mouse");

  const viewW = MAP_WIDTH / view.zoom;
  const viewH = MAP_HEIGHT / view.zoom;

  const zoomBy = useCallback((factor: number, cx?: number, cy?: number) => {
    setView((v) => {
      const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * factor));
      // Keep the given map point (default: view center) fixed on screen
      const w = MAP_WIDTH / v.zoom;
      const h = MAP_HEIGHT / v.zoom;
      const px = cx ?? v.x + w / 2;
      const py = cy ?? v.y + h / 2;
      const newW = MAP_WIDTH / newZoom;
      const newH = MAP_HEIGHT / newZoom;
      return clampView({
        zoom: newZoom,
        x: px - ((px - v.x) / w) * newW,
        y: py - ((py - v.y) / h) * newH,
      });
    });
  }, []);

  /** Converts a mouse event position to map coordinates. */
  const toMapCoords = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const rect = svgRef.current!.getBoundingClientRect();
      return {
        x: view.x + ((e.clientX - rect.left) / rect.width) * viewW,
        y: view.y + ((e.clientY - rect.top) / rect.height) * viewH,
      };
    },
    [view, viewW, viewH]
  );

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${viewW} ${viewH}`}
        style={{
          width: "100%",
          height: "100%",
          background: "#12283d",
          display: "block",
          touchAction: "none",
        }}
        onWheel={(e) => {
          const point = toMapCoords(e);
          zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, point.x, point.y);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          lastPointerTypeRef.current = e.pointerType;
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointersRef.current.size === 2) {
            // Second finger down — switch from panning to pinch-zoom.
            const [p1, p2] = [...pointersRef.current.values()];
            pinchRef.current = { dist: Math.hypot(p1.x - p2.x, p1.y - p2.y), view };
            dragRef.current = null;
            movedRef.current = true;
            return;
          }
          dragRef.current = { startX: e.clientX, startY: e.clientY, view };
          movedRef.current = false;
          (e.target as Element).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pointersRef.current.has(e.pointerId)) {
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }

          const pinch = pinchRef.current;
          if (pinch && pointersRef.current.size >= 2) {
            const [p1, p2] = [...pointersRef.current.values()];
            const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
            if (dist < 1) return;
            const rect = svgRef.current!.getBoundingClientRect();
            const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
            const startW = MAP_WIDTH / pinch.view.zoom;
            const startH = MAP_HEIGHT / pinch.view.zoom;
            // Map point under the pinch midpoint stays fixed on screen.
            const mapX =
              pinch.view.x + ((mid.x - rect.left) / rect.width) * startW;
            const mapY =
              pinch.view.y + ((mid.y - rect.top) / rect.height) * startH;
            const newZoom = Math.min(
              MAX_ZOOM,
              Math.max(MIN_ZOOM, pinch.view.zoom * (dist / pinch.dist))
            );
            const newW = MAP_WIDTH / newZoom;
            const newH = MAP_HEIGHT / newZoom;
            setView(
              clampView({
                zoom: newZoom,
                x: mapX - ((mid.x - rect.left) / rect.width) * newW,
                y: mapY - ((mid.y - rect.top) / rect.height) * newH,
              })
            );
            return;
          }

          const drag = dragRef.current;
          if (!drag) return;
          if (
            Math.abs(e.clientX - drag.startX) > 6 ||
            Math.abs(e.clientY - drag.startY) > 6
          ) {
            movedRef.current = true;
          }
          if (!movedRef.current) return;
          const rect = svgRef.current!.getBoundingClientRect();
          const dx = ((e.clientX - drag.startX) / rect.width) * viewW;
          const dy = ((e.clientY - drag.startY) / rect.height) * viewH;
          setView(
            clampView({ ...drag.view, x: drag.view.x - dx, y: drag.view.y - dy })
          );
        }}
        onPointerUp={(e) => {
          pointersRef.current.delete(e.pointerId);
          if (pointersRef.current.size < 2) pinchRef.current = null;
          dragRef.current = null;
        }}
        onPointerCancel={(e) => {
          pointersRef.current.delete(e.pointerId);
          if (pointersRef.current.size < 2) pinchRef.current = null;
          dragRef.current = null;
        }}
        // Touch has no right-click: with an army selected, a tap on the map
        // issues the move order (capture phase, so country selection below
        // doesn't fire). Tapping near one of your own armies still switches
        // selection instead.
        onClickCapture={(e) => {
          if (movedRef.current) return;
          if (!selectedArmyId || lastPointerTypeRef.current !== "touch") return;
          const point = toMapCoords(e);
          const nearOwnArmy = armies.some(
            (a) =>
              a.ownerId === playerCountryId &&
              Math.hypot(a.x - point.x, a.y - point.y) <= 10
          );
          if (nearOwnArmy) return;
          e.stopPropagation();
          setArmyTarget(selectedArmyId, [
            Math.min(MAP_WIDTH, Math.max(0, point.x)),
            Math.min(MAP_HEIGHT, Math.max(0, point.y)),
          ]);
        }}
        onClick={() => {
          if (!movedRef.current) selectCountry(null);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          // Right-click orders the selected army to move (spec: sağ tık hedef)
          if (selectedArmyId) {
            const point = toMapCoords(e);
            setArmyTarget(selectedArmyId, [
              Math.min(MAP_WIDTH, Math.max(0, point.x)),
              Math.min(MAP_HEIGHT, Math.max(0, point.y)),
            ]);
          }
        }}
      >
        {/* Diagonal-stripe patterns used to mark occupied countries */}
        <defs>
          {countries.map((c) => (
            <pattern
              key={c.id}
              id={`occupied-${c.id}`}
              width={7}
              height={7}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width={3.5} height={7} fill={c.color} opacity={0.85} />
            </pattern>
          ))}
        </defs>
        {countries.map((country) => {
          const occupierId = getOccupier(country.id, occupationPoints);
          const occupierCountry = occupierId
            ? countries.find((c) => c.id === occupierId)
            : undefined;
          return (
          <CountryPolygon
            key={country.id}
            country={country}
            isSelected={country.id === selectedCountryId}
            isPlayer={country.id === playerCountryId}
            zoom={view.zoom}
            occupier={
              occupierCountry
                ? {
                    id: occupierCountry.id,
                    color: occupierCountry.color,
                    atWar:
                      getRelation(relations, country.id, occupierCountry.id) ===
                      "war",
                  }
                : null
            }
            relationToPlayer={
              playerCountryId
                ? getRelation(relations, playerCountryId, country.id)
                : "peace"
            }
            onSelect={(id) => {
              if (!movedRef.current) selectCountry(id);
            }}
          />
          );
        })}
        {occupationPoints.map((op) => {
          const owner = countries.find((c) => c.id === op.ownerId);
          const captured = op.ownerId !== op.countryId;
          return (
            <g key={op.id} pointerEvents="none">
              <circle cx={op.x} cy={op.y} r={3.5} fill="#1c1c1c" opacity={0.85} />
              <circle
                cx={op.x}
                cy={op.y}
                r={2}
                fill={captured ? owner?.color ?? "#f0d060" : "#f0d060"}
                stroke={captured ? "#ffffff" : "none"}
                strokeWidth={captured ? 0.6 : 0}
              />
            </g>
          );
        })}
        {(playerCountryId
          ? getVisibleArmies(armies, playerCountryId, relations)
          : armies
        ).map((army) => (
            <ArmyMarker
              key={army.id}
              army={army}
              color={
                countries.find((c) => c.id === army.ownerId)?.color ?? "#888888"
              }
              isSelected={army.id === selectedArmyId}
              onSelect={(id) => {
                // Only the player's own armies take orders.
                if (!movedRef.current && army.ownerId === playerCountryId) {
                  selectArmy(id);
                }
              }}
            />
          ))}
      </svg>
      <MapControls
        onZoomIn={() => zoomBy(1.4)}
        onZoomOut={() => zoomBy(1 / 1.4)}
        onReset={() => setView(INITIAL_VIEW)}
      />
    </div>
  );
}
