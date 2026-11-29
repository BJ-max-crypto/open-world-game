"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { BoxGeometry, BufferAttribute, Color, type BufferGeometry, type Group } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FOUNDATION } from "@/game/config/foundation";
import { consumePressed, type KeyState } from "@/game/input/useKeyState";
import type { PlayerPose } from "@/game/player/pose";
import type { RidePin } from "@/game/player/ThirdPersonPlayer";
import {
  APARTMENT_FLOORS,
  CALIZA,
  CAR,
  SHAFT,
  carCenter,
  crownSolid,
  floorLabel,
  floorsAround,
  interiorShouldLoad,
  levelY,
  shellSolids,
  solidsFor,
  toLocal,
  type Solid,
} from "@/game/world/interiors/caliza/plan";

const FEET = FOUNDATION.capsuleHalf + FOUNDATION.capsuleRadius;

export interface InteriorUi {
  prompt: string;
  menu: boolean;
  current: number;
  floors: { index: number; label: string }[];
  /** Set by the floor buttons. The tower consumes it. */
  choice: number | null;
}

interface CalizaTowerProps {
  pose: RefObject<PlayerPose>;
  keys: RefObject<KeyState | null>;
  rideRef: RefObject<RidePin | null>;
  uiRef: RefObject<InteriorUi>;
}

type Phase = "ready" | "closing" | "moving" | "opening";

/**
 * Walkable lower stack of Caliza. The exterior mesh is not rebuilt.
 * Detailed floors mount only while the player is inside or at the door.
 */
export function CalizaTower({ pose, keys, rideRef, uiRef }: CalizaTowerProps) {
  const carRef = useRef<Group>(null);
  const floorY = useRef(levelY(0));
  const phase = useRef<Phase>("ready");
  const fromY = useRef(levelY(0));
  const toY = useRef(levelY(0));
  const travel = useRef(1);
  const duration = useRef(1);
  const here = useRef(0);
  const destination = useRef(0);
  const menu = useRef(false);
  const [openDoors, setOpenDoors] = useState(true);
  const [stop, setStop] = useState(0);
  const [entranceOpen, setEntranceOpen] = useState(false);
  const [floors, setFloors] = useState<number[]>([]);
  const [detail, setDetail] = useState(0);
  const mounted = useRef("");
  const mountedFloors = useRef<number[]>([]);
  const reserved = useRef<number | null>(null);

  useEffect(() => {
    mountedFloors.current = floors;
  }, [floors]);

  const shell = useMemo(() => shellSolids(), []);
  const crown = useMemo(() => crownSolid(), []);
  const picks = useMemo(
    () => Array.from({ length: APARTMENT_FLOORS + 1 }, (_, index) => ({ index, label: floorLabel(index) })),
    [],
  );

  useFrame((_, delta) => {
    const body = pose.current;
    const local = toLocal(body.x, body.z);
    const feet = body.y - FEET;
    const insideTower = interiorShouldLoad(local.x, local.z, feet);
    const nextFloors = insideTower ? floorsAround(feet) : [];
    if (reserved.current !== null && !nextFloors.includes(reserved.current)) nextFloors.push(reserved.current);
    const key = nextFloors.join(",");
    if (key !== mounted.current) {
      mounted.current = key;
      setFloors(nextFloors);
    }
    const detailFloor = floorIndex(feet);
    setDetail((current) => (current === detailFloor ? current : detailFloor));

    const nearEntrance = Math.hypot(local.x - CALIZA.hx, local.z) < 2.6 && feet < 3;
    setEntranceOpen((current) => (current === nearEntrance ? current : nearEntrance));

    const center = carCenter();
    const inCar = local.x > CAR.x0 + 0.15 && local.x < CAR.x1 - 0.15 && local.z > CAR.z0 + 0.15 && local.z < CAR.z1 - 0.15;
    const onCar = Math.abs(feet - floorY.current) < 0.45;
    const outsidePanel =
      Math.abs(local.x - (SHAFT.x1 + 0.7)) < 0.8 &&
      Math.abs(local.z - center.z) < 1.1 &&
      Math.abs(feet - levelY(floorIndex(feet))) < 0.6;

    stepCar(Math.min(delta, 0.5));
    const car = carRef.current;
    if (car) car.position.set(center.x, floorY.current, center.z);

    const riding = phase.current !== "ready";
    if (riding && inCar) {
      rideRef.current = {
        x: CALIZA.x + center.x,
        y: floorY.current + FEET,
        z: CALIZA.z + center.z,
      };
    } else if (!riding) {
      rideRef.current = null;
    }

    const choice = uiRef.current.choice;
    if (choice !== null) {
      uiRef.current.choice = null;
      menu.current = false;
      if (phase.current === "ready" && choice !== here.current && inCar && onCar) beginTrip(choice);
    }
    const keyState = keys.current;
    const pressed = keyState ? consumePressed(keyState, "KeyE") : false;
    if (pressed && phase.current === "ready" && inCar && onCar && openDoors) {
      menu.current = !menu.current;
    } else if (pressed && phase.current === "ready" && outsidePanel && !inCar) {
      const floor = floorIndex(feet);
      if (floor !== here.current) beginTrip(floor);
    }
    if (menu.current && keyState && phase.current === "ready") {
      for (let index = 0; index <= APARTMENT_FLOORS; index += 1) {
        if (!consumePressed(keyState, `Digit${index + 1}`)) continue;
        menu.current = false;
        if (index !== here.current) beginTrip(index);
      }
    }
    if (!inCar) menu.current = false;

    let prompt = "";
    if (phase.current === "moving") prompt = `Elevator · ${floorLabel(destination.current)}`;
    else if (menu.current) prompt = "Choose a floor";
    else if (inCar && onCar && openDoors) prompt = "E  Elevator";
    else if (outsidePanel && here.current !== floorIndex(feet) && phase.current === "ready") prompt = "E  Call elevator";
    else if (nearEntrance) prompt = entranceOpen ? "" : "Door";

    uiRef.current.prompt = prompt;
    uiRef.current.menu = menu.current;
    uiRef.current.current = here.current;
    uiRef.current.floors = picks;

    const doorsShouldOpen = phase.current === "ready" && travel.current >= 1;
    setOpenDoors((current) => (current === doorsShouldOpen ? current : doorsShouldOpen));
  });

  function beginTrip(floor: number) {
    menu.current = false;
    reserved.current = floor;
    destination.current = floor;
    phase.current = "closing";
    travel.current = 0;
    duration.current = 0.45;
    setOpenDoors(false);
  }

  function stepCar(delta: number) {
    if (phase.current === "ready") return;
    travel.current += delta / duration.current;
    if (phase.current === "closing") {
      if (travel.current < 1) return;
      fromY.current = levelY(here.current);
      toY.current = levelY(destination.current);
      const span = Math.max(1, Math.abs(destination.current - here.current));
      duration.current = 0.85 * span + 0.4;
      travel.current = 0;
      phase.current = "moving";
      return;
    }
    if (phase.current === "moving") {
      const t = Math.min(travel.current, 1);
      const eased = t * t * (3 - 2 * t);
      floorY.current = fromY.current + (toY.current - fromY.current) * eased;
      if (travel.current < 1) return;
      floorY.current = toY.current;
      here.current = destination.current;
      setStop(destination.current);
      phase.current = "opening";
      travel.current = 0;
      duration.current = 0.5;
      return;
    }
    if (travel.current >= 1 && mountedFloors.current.includes(destination.current)) {
      phase.current = "ready";
      reserved.current = null;
      travel.current = 1;
    }
  }

  return (
    <group position={[CALIZA.x, 0, CALIZA.z]}>
      <Merged solids={shell} />
      <Colliders solids={shell} />
      <Colliders solids={[crown]} />
      <DoorLeaves open={entranceOpen} />
      {floors.map((floor) => (
        <Floor key={floor} floor={floor} detailed={floor <= detail} />
      ))}
      {floors.map((floor) => (
        <ElevatorDoors key={`door-${floor}`} open={openDoors && floor === stop} y={levelY(floor)} />
      ))}
      <group ref={carRef} position={[carCenter().x, levelY(0), carCenter().z]}>
        <mesh position={[0, 0.01, 0]}>
          <boxGeometry args={[CAR.x1 - CAR.x0 - 0.16, 0.04, CAR.z1 - CAR.z0 - 0.16]} />
          <meshStandardMaterial color="#d9d3c8" roughness={0.35} metalness={0.08} />
        </mesh>
        <mesh position={[0, 1.2, (CAR.z0 - CAR.z1) / 2 + 0.06]}>
          <boxGeometry args={[CAR.x1 - CAR.x0 - 0.24, 2.15, 0.06]} />
          <meshStandardMaterial color="#ece7df" roughness={0.7} />
        </mesh>
        <mesh position={[(CAR.x0 - CAR.x1) / 2 + 0.06, 1.2, 0]}>
          <boxGeometry args={[0.06, 2.15, CAR.z1 - CAR.z0 - 0.2]} />
          <meshStandardMaterial color="#ece7df" roughness={0.7} />
        </mesh>
        <mesh position={[(CAR.x1 - carCenter().x) - 0.16, 1.25, 0]}>
          <boxGeometry args={[0.04, 0.72, 0.36]} />
          <meshStandardMaterial color="#b08d57" metalness={0.45} roughness={0.35} />
        </mesh>
      </group>
      {floors.includes(0) ? <pointLight position={[3, 4.4, 0.2]} intensity={28} distance={18} color="#fff0d8" /> : null}
      {floors.filter((floor) => floor > 0).slice(0, 2).map((floor) => (
        <pointLight key={`light-${floor}`} position={[4, levelY(floor) + 2.35, 0]} intensity={14} distance={14} color="#fff4e4" />
      ))}
    </group>
  );
}

function floorIndex(feet: number) {
  let best = 0;
  for (let index = 1; index <= APARTMENT_FLOORS; index += 1) {
    if (feet >= levelY(index) - 0.4) best = index;
  }
  return best;
}

function Floor({ floor, detailed }: { floor: number; detailed: boolean }) {
  const solids = useMemo(() => solidsFor(floor, detailed), [floor, detailed]);
  return (
    <group>
      <Merged solids={solids} />
      <Colliders solids={solids} />
      {floor > 0 ? <ApartmentDoors floor={floor} /> : null}
    </group>
  );
}

function Merged({ solids }: { solids: Solid[] }) {
  const opaque = useMemo(() => paint(solids.filter((solid) => !solid.glass)), [solids]);
  const glass = useMemo(() => paint(solids.filter((solid) => solid.glass)), [solids]);
  return (
    <group>
      {opaque ? (
        <mesh geometry={opaque} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.82} />
        </mesh>
      ) : null}
      {glass ? (
        <mesh geometry={glass}>
          <meshStandardMaterial vertexColors transparent opacity={0.28} roughness={0.08} metalness={0.15} />
        </mesh>
      ) : null}
    </group>
  );
}

function paint(solids: Solid[]): BufferGeometry | null {
  if (solids.length === 0) return null;
  const parts = solids.map((solid) => {
    const geometry = new BoxGeometry(Math.max(solid.w, 0.02), Math.max(solid.h, 0.02), Math.max(solid.d, 0.02));
    geometry.translate(solid.x, solid.y, solid.z);
    const color = new Color(solid.color);
    const values = new Float32Array(geometry.attributes.position.count * 3);
    for (let index = 0; index < geometry.attributes.position.count; index += 1) {
      values[index * 3] = color.r;
      values[index * 3 + 1] = color.g;
      values[index * 3 + 2] = color.b;
    }
    geometry.setAttribute("color", new BufferAttribute(values, 3));
    return geometry;
  });
  return mergeGeometries(parts);
}

function Colliders({ solids }: { solids: Solid[] }) {
  const blocks = solids.filter((solid) => solid.collision);
  if (blocks.length === 0) return null;
  return (
    <RigidBody type="fixed" colliders={false} friction={0.95}>
      {blocks.map((solid) => (
        <CuboidCollider key={solid.id} position={[solid.x, solid.y, solid.z]} args={[solid.w / 2, solid.h / 2, solid.d / 2]} />
      ))}
    </RigidBody>
  );
}

function DoorLeaves({ open }: { open: boolean }) {
  return (
    <group>
      <Swing hinge={[CALIZA.hx - 0.02, 0, -1.02]} width={1} open={open} direction={1} color="#e7dcc8" />
      <Swing hinge={[CALIZA.hx - 0.02, 0, 1.02]} width={1} open={open} direction={-1} color="#e7dcc8" />
      {open ? null : (
        <RigidBody type="fixed" position={[CALIZA.hx - 0.02, 1.2, 0]} colliders={false}>
          <CuboidCollider args={[0.04, 1.15, 1.02]} />
        </RigidBody>
      )}
    </group>
  );
}

function ApartmentDoors({ floor }: { floor: number }) {
  const y = levelY(floor);
  return (
    <group>
      <Swing hinge={[5.95, y, 1.32]} width={0.95} open direction={1} color="#c8ad86" />
      <Swing hinge={[1.75, y, -1.32]} width={0.95} open direction={-1} color="#c8ad86" />
    </group>
  );
}

function ElevatorDoors({ open, y }: { open: boolean; y: number }) {
  const center = carCenter();
  return (
    <group>
      <mesh position={[SHAFT.x1 + 0.04, y + 1.15, center.z - (open ? 0.85 : 0.32)]}>
        <boxGeometry args={[0.06, 2.2, 0.62]} />
        <meshStandardMaterial color="#c5b49a" metalness={0.45} roughness={0.35} />
      </mesh>
      <mesh position={[SHAFT.x1 + 0.04, y + 1.15, center.z + (open ? 0.85 : 0.32)]}>
        <boxGeometry args={[0.06, 2.2, 0.62]} />
        <meshStandardMaterial color="#c5b49a" metalness={0.45} roughness={0.35} />
      </mesh>
      {open ? null : (
        <RigidBody type="fixed" position={[SHAFT.x1 + 0.04, y + 1.15, center.z]} colliders={false}>
          <CuboidCollider args={[0.05, 1.1, 0.7]} />
        </RigidBody>
      )}
    </group>
  );
}

function Swing({
  hinge,
  width,
  open,
  direction,
  color,
}: {
  hinge: [number, number, number];
  width: number;
  open: boolean;
  direction: number;
  color: string;
}) {
  const ref = useRef<import("three").Group>(null);
  useFrame((_, delta) => {
    const group = ref.current;
    if (!group) return;
    const target = open ? direction * 1.15 : 0;
    group.rotation.y += (target - group.rotation.y) * Math.min(1, delta * 7);
  });
  return (
    <group ref={ref} position={hinge}>
      <mesh position={[direction > 0 ? width / 2 : -width / 2, 1.15, 0]} castShadow>
        <boxGeometry args={[width, 2.2, 0.06]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
    </group>
  );
}
