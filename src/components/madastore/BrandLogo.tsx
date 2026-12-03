import horizontal from "@/assets/madao-horizontal.png.asset.json";
import square from "@/assets/madao-square.png.asset.json";

export function BrandLogo({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  return (
    <img
      src={compact ? square.url : horizontal.url}
      alt={compact ? "MADAO" : "MADAO — SHOP SMART • LIVE BETTER"}
      width={compact ? 1254 : 1496}
      height={compact ? 1254 : 574}
      className={`block max-w-full shrink-0 object-contain ${className}`}
    />
  );
}