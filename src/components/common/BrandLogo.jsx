import PathWiseLogo from './PathWiseLogo';

export default function BrandLogo({ compact = false, size = 'small' }) {
  return (
    <PathWiseLogo
      variant={compact ? 'icon' : 'full'}
      size={size}
    />
  );
}
