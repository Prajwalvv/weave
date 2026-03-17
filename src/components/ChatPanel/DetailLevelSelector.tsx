import { CourseDetailLevel, COURSE_DETAIL_LEVELS } from '@/lib/course-builder/types';

interface DetailLevelSelectorProps {
  value: CourseDetailLevel;
  onChange: (level: CourseDetailLevel) => void;
}

export const DetailLevelSelector: React.FC<DetailLevelSelectorProps> = ({ value, onChange }) => {
  return (
    <div className="space-y-2">
      <label className="text-cloud-zinc text-xs font-medium">Course Detail Level</label>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(COURSE_DETAIL_LEVELS) as CourseDetailLevel[]).map((level) => {
          const config = COURSE_DETAIL_LEVELS[level];
          const isSelected = value === level;
          
          return (
            <button
              key={level}
              onClick={() => onChange(level)}
              className={`p-3 rounded-lg text-left transition-all ${
                isSelected
                  ? 'bg-safety-orange/20 border-2 border-safety-orange'
                  : 'bg-graphite-800/50 border-2 border-graphite-700/50 hover:border-graphite-600'
              }`}
            >
              <div className={`font-medium text-sm mb-1 ${
                isSelected ? '' : 'text-paper-white'
              }`}
              style={isSelected ? { color: 'var(--accent-text)' } : undefined}>
                {config.name}
              </div>
              <div className="text-xs text-cloud-zinc/70 mb-1">
                {config.description}
              </div>
              <div className="text-xs text-cloud-zinc/50">
                {config.chapters}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
