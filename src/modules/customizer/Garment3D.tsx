import { Suspense, useMemo, type JSX } from "react";
import { RoundedBox, Decal, useTexture } from "@react-three/drei";
import type { ProductType } from "@/modules/marketplace/useMaterialEstimator";

export type PrintSpot = "peito-esquerdo" | "frente-central" | "costas" | "manga";

export interface DecalTransform {
  /** Multiplicador aplicado sobre o tamanho base do preset (0.5x–2x). */
  scaleMultiplier: number;
  /** Rotação extra do usuário, em graus. */
  rotationDeg: number;
  opacity: number;
}

interface GarmentProps {
  productType: ProductType;
  color: string;
  logoUrl: string | null;
  printSpot: PrintSpot;
  decalTransform: DecalTransform;
}

/** Malhas com acabamento fosco (algodão / moletom) vs. brilho suave (dry-fit / poliamida). */
const FABRIC_ROUGHNESS: Record<ProductType, { roughness: number; metalness: number }> = {
  tshirt_sport: { roughness: 0.45, metalness: 0.04 },
  // Piquet de algodão: fosco, textura mais "seca" que o dry-fit.
  polo: { roughness: 0.7, metalness: 0.02 },
  oversized: { roughness: 0.85, metalness: 0 },
  tshirt_dryfit: { roughness: 0.32, metalness: 0.06 },
  oversized_streetwear: { roughness: 0.88, metalness: 0 },
  hoodie: { roughness: 0.92, metalness: 0 },
  jaqueta_corta_vento: { roughness: 0.28, metalness: 0.08 },
  regata: { roughness: 0.38, metalness: 0.05 },
  jogger: { roughness: 0.9, metalness: 0 },
  bone: { roughness: 0.8, metalness: 0 },
};

const degToRad = (deg: number) => (deg * Math.PI) / 180;

/** Presets de posição/rotação/tamanho do decal por região da peça, em coordenadas locais do torso. */
const PRINT_SPOT_PRESET: Record<PrintSpot, { position: [number, number, number]; rotation: [number, number, number]; scale: number }> = {
  "peito-esquerdo": { position: [-0.42, 0.35, 0.27], rotation: [0, 0, 0], scale: 0.32 },
  "frente-central": { position: [0, -0.05, 0.27], rotation: [0, 0, 0], scale: 0.75 },
  costas: { position: [0, 0.05, -0.27], rotation: [0, Math.PI, 0], scale: 0.85 },
  manga: { position: [0.72, 0.45, 0.12], rotation: [0, 0.55, 0], scale: 0.22 },
};

function LogoDecal({ url, printSpot, transform }: { url: string; printSpot: PrintSpot; transform: DecalTransform }) {
  const texture = useTexture(url);
  const preset = PRINT_SPOT_PRESET[printSpot];
  const finalScale = preset.scale * transform.scaleMultiplier;

  return (
    <Decal
      position={preset.position}
      rotation={[preset.rotation[0], preset.rotation[1], preset.rotation[2] + degToRad(transform.rotationDeg)]}
      scale={finalScale}
    >
      <meshStandardMaterial
        map={texture}
        transparent
        opacity={transform.opacity}
        polygonOffset
        polygonOffsetFactor={-4}
        depthTest
        depthWrite={false}
      />
    </Decal>
  );
}

/**
 * Peças construídas com geometria primitiva (placeholder realista via
 * código) — substituível por modelos .glb profissionais no futuro sem
 * mudar a API do componente (productType/color/logoUrl/printSpot).
 */
export function Garment3D({ productType, color, logoUrl, printSpot, decalTransform }: GarmentProps) {
  const { roughness, metalness } = FABRIC_ROUGHNESS[productType];
  const materialProps = useMemo(() => ({ color, roughness, metalness }), [color, roughness, metalness]);

  const decalNode = logoUrl ? (
    <Suspense fallback={null}>
      <LogoDecal url={logoUrl} printSpot={printSpot} transform={decalTransform} />
    </Suspense>
  ) : null;

  switch (productType) {
    case "polo":
      return <PoloMesh materialProps={materialProps} decal={decalNode} />;
    case "hoodie":
      return <HoodieMesh materialProps={materialProps} decal={decalNode} />;
    case "jaqueta_corta_vento":
      return <JacketMesh materialProps={materialProps} decal={decalNode} />;
    case "regata":
      return <TankMesh materialProps={materialProps} decal={decalNode} />;
    case "oversized_streetwear":
    case "oversized":
      return <TshirtMesh materialProps={materialProps} decal={decalNode} oversized />;
    case "jogger":
      return <JoggerMesh materialProps={materialProps} decal={decalNode} />;
    case "bone":
      return <CapMesh materialProps={materialProps} decal={decalNode} />;
    default:
      return <TshirtMesh materialProps={materialProps} decal={decalNode} />;
  }
}

interface MeshProps {
  materialProps: { color: string; roughness: number; metalness: number };
  decal: JSX.Element | null;
}

function Sleeves({ materialProps, oversized = false }: { materialProps: MeshProps["materialProps"]; oversized?: boolean }) {
  const len = oversized ? 0.85 : 0.75;
  return (
    <>
      <mesh position={[-0.95, 0.55, 0]} rotation={[0, 0, 0.35]} castShadow>
        <cylinderGeometry args={[0.22, 0.18, len, 16]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      <mesh position={[0.95, 0.55, 0]} rotation={[0, 0, -0.35]} castShadow>
        <cylinderGeometry args={[0.22, 0.18, len, 16]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
    </>
  );
}

function TshirtMesh({ materialProps, decal, oversized = false }: MeshProps & { oversized?: boolean }) {
  const width = oversized ? 1.9 : 1.6;
  const height = oversized ? 2.15 : 2;
  return (
    <group>
      <RoundedBox args={[width, height, 0.45]} radius={0.16} smoothness={4} castShadow>
        <meshStandardMaterial {...materialProps} />
        {decal}
      </RoundedBox>
      <Sleeves materialProps={materialProps} oversized={oversized} />
      {/* Gola */}
      <mesh position={[0, 0.98, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.28, 0.06, 12, 24, Math.PI]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
    </group>
  );
}

function PoloMesh({ materialProps, decal }: MeshProps) {
  return (
    <group>
      <RoundedBox args={[1.55, 1.95, 0.44]} radius={0.15} smoothness={4} castShadow>
        <meshStandardMaterial {...materialProps} />
        {decal}
      </RoundedBox>
      <Sleeves materialProps={materialProps} />
      {/* Gola polo — duas abas planas formando um V */}
      <mesh position={[-0.13, 0.98, 0.18]} rotation={[0.25, 0, -0.5]}>
        <boxGeometry args={[0.32, 0.16, 0.02]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      <mesh position={[0.13, 0.98, 0.18]} rotation={[0.25, 0, 0.5]}>
        <boxGeometry args={[0.32, 0.16, 0.02]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      {/* Platina de botões */}
      <mesh position={[0, 0.72, 0.23]}>
        <boxGeometry args={[0.1, 0.32, 0.02]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      <mesh position={[0, 0.82, 0.25]}>
        <sphereGeometry args={[0.025, 10, 10]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.7, 0.25]}>
        <sphereGeometry args={[0.025, 10, 10]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.58, 0.25]}>
        <sphereGeometry args={[0.025, 10, 10]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
      </mesh>
    </group>
  );
}

function HoodieMesh({ materialProps, decal }: MeshProps) {
  return (
    <group>
      <RoundedBox args={[1.85, 2.2, 0.5]} radius={0.16} smoothness={4} castShadow>
        <meshStandardMaterial {...materialProps} />
        {decal}
      </RoundedBox>
      <Sleeves materialProps={materialProps} oversized />
      {/* Capuz */}
      <mesh position={[0, 1.25, -0.15]} rotation={[0.3, 0, 0]} castShadow>
        <sphereGeometry args={[0.42, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      {/* Bolso canguru */}
      <mesh position={[0, -0.55, 0.28]}>
        <boxGeometry args={[0.9, 0.5, 0.08]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      {/* Cordões */}
      <mesh position={[-0.12, 0.75, 0.3]} rotation={[0, 0, 0.1]}>
        <cylinderGeometry args={[0.015, 0.015, 0.5, 8]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
      </mesh>
      <mesh position={[0.12, 0.75, 0.3]} rotation={[0, 0, -0.1]}>
        <cylinderGeometry args={[0.015, 0.015, 0.5, 8]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
      </mesh>
    </group>
  );
}

function JacketMesh({ materialProps, decal }: MeshProps) {
  return (
    <group>
      <RoundedBox args={[1.7, 2.1, 0.48]} radius={0.14} smoothness={4} castShadow>
        <meshStandardMaterial {...materialProps} />
        {decal}
      </RoundedBox>
      <Sleeves materialProps={materialProps} />
      {/* Zíper central */}
      <mesh position={[0, 0, 0.25]}>
        <boxGeometry args={[0.05, 2.0, 0.02]} />
        <meshStandardMaterial color="#0F172A" roughness={0.3} metalness={0.6} />
      </mesh>
      {/* Gola alta */}
      <mesh position={[0, 1.05, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.3, 0.32, 0.22, 16, 1, true]} />
        <meshStandardMaterial {...materialProps} side={2} />
      </mesh>
    </group>
  );
}

function TankMesh({ materialProps, decal }: MeshProps) {
  return (
    <group>
      <RoundedBox args={[1.35, 1.95, 0.4]} radius={0.14} smoothness={4} castShadow>
        <meshStandardMaterial {...materialProps} />
        {decal}
      </RoundedBox>
      {/* Alças */}
      <mesh position={[-0.4, 1.15, 0]}>
        <boxGeometry args={[0.16, 0.4, 0.35]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      <mesh position={[0.4, 1.15, 0]}>
        <boxGeometry args={[0.16, 0.4, 0.35]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
    </group>
  );
}

function JoggerMesh({ materialProps, decal }: MeshProps) {
  return (
    <group position={[0, -0.2, 0]}>
      {/* Cintura */}
      <RoundedBox args={[1.3, 0.55, 0.5]} radius={0.18} smoothness={4} castShadow position={[0, 0.85, 0]}>
        <meshStandardMaterial {...materialProps} />
        {decal}
      </RoundedBox>
      {/* Pernas */}
      <mesh position={[-0.32, -0.3, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.22, 1.9, 20]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      <mesh position={[0.32, -0.3, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.22, 1.9, 20]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      {/* Punhos elásticos no tornozelo */}
      <mesh position={[-0.32, -1.28, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.12, 20]} />
        <meshStandardMaterial color="#1E293B" roughness={0.7} />
      </mesh>
      <mesh position={[0.32, -1.28, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.12, 20]} />
        <meshStandardMaterial color="#1E293B" roughness={0.7} />
      </mesh>
    </group>
  );
}

function CapMesh({ materialProps, decal }: MeshProps) {
  return (
    <group rotation={[0, 0, 0]}>
      {/* Copa */}
      <mesh position={[0, 0.15, 0]} castShadow>
        <sphereGeometry args={[0.62, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        <meshStandardMaterial {...materialProps} />
        {decal}
      </mesh>
      {/* Aba */}
      <mesh position={[0, -0.02, 0.55]} rotation={[-0.32, 0, 0]}>
        <cylinderGeometry args={[0.55, 0.55, 0.04, 24, 1, false, 0, Math.PI]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
      {/* Botão no topo */}
      <mesh position={[0, 0.75, 0]}>
        <sphereGeometry args={[0.05, 12, 12]} />
        <meshStandardMaterial {...materialProps} />
      </mesh>
    </group>
  );
}
