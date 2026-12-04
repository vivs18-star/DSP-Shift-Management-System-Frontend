import { useApplicationCount } from '@api/dspApplication';

type Props = {
  onClick: () => void;
};

const PotentialDspButton = ({ onClick }: Props) => {
  const { data: count } = useApplicationCount();
  const n = typeof count === 'number' ? count : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg border border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 transition-colors shrink-0"
    >
      <span>Potential New DSP&apos;s</span>
      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold rounded-full bg-orange-500 text-white">
        {n}
      </span>
    </button>
  );
};

export default PotentialDspButton;
