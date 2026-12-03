interface LogoProps {
  large?: boolean;
  showName?: boolean;
  nameClassName?: string;
  className?: string;
}

export default function Logo({
  large = false,
  showName = true,
  nameClassName = '',
  className = '',
}: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="Logo aplikasi"
        width={large ? 96 : 40}
        height={large ? 96 : 40}
        className={large ? 'app-logo--large' : 'app-logo'}
      />
      {showName && (
        <span className={`font-extrabold text-gray-900 ${nameClassName}`}>
          SakuKOEH
        </span>
      )}
    </span>
  );
}
