import Image from 'next/image';

interface LogoProps {
  size?: number;
  showName?: boolean;
  className?: string;
  nameClassName?: string;
}

export default function Logo({ size = 32, showName = true, className = '', nameClassName = '' }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Image
        src="/logo.svg"
        alt="SakuKOEH Logo"
        width={size}
        height={size}
        className="rounded-lg flex-shrink-0"
        priority
      />
      {showName && (
        <span className={`font-extrabold text-gray-900 ${nameClassName}`}>
          SakuKOEH
        </span>
      )}
    </span>
  );
}
