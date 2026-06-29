import appLogo from '../assets/generated/app-logo.png';
import creditsIcon from '../assets/generated/icon-credits.png';
import evidenceIcon from '../assets/generated/icon-evidence.png';
import roomIcon from '../assets/generated/icon-room.png';
import securityIcon from '../assets/generated/icon-security.png';

const assetMap = {
  logo: appLogo,
  credits: creditsIcon,
  evidence: evidenceIcon,
  room: roomIcon,
  security: securityIcon,
};

type AssetIconName = keyof typeof assetMap;

interface AssetIconProps {
  name: AssetIconName;
  className?: string;
  alt?: string;
}

export default function AssetIcon({ name, className = '', alt = '' }: AssetIconProps) {
  return <img className={`asset-icon ${className}`} src={assetMap[name]} alt={alt} loading="lazy" />;
}
