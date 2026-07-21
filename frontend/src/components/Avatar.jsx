const PALETTE = ['#1F7A5C', '#C1502E', '#C9971C', '#3C4F49', '#12241F'];

const getColorForName = (name = '') => {
  const sum = name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return PALETTE[sum % PALETTE.length];
};

export default function Avatar({ name = '', url = '', size = 36 }) {
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        style={{ width: size, height: size }}
        className="rounded-full object-cover border border-hairline"
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size, backgroundColor: getColorForName(name) }}
      className="rounded-full flex items-center justify-center text-paper font-mono-tab text-xs font-medium shrink-0"
    >
      {initials || '?'}
    </div>
  );
}
