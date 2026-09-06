/**
 * Typed Preact Icon Component rendering Lucide SVG paths
 */
import type { FunctionalComponent } from "preact";
import { ICONS, type IconName } from "../../utils/icons";

export interface IconProps {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}

export const Icon: FunctionalComponent<IconProps> = ({
  name,
  className = "w-4 h-4",
  strokeWidth = 2,
}) => {
  const svgInner = ICONS[name] || ICONS["sparkles"];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      dangerouslySetInnerHTML={{ __html: svgInner }}
    />
  );
};

