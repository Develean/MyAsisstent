import React from 'react';
import {
  Calculator,
  Atom,
  Globe,
  FlaskConical,
  Leaf,
  Landmark,
  Palette,
  Cpu,
  Activity,
  BookOpen,
  Languages,
} from 'lucide-react-native';
import { resolveSubjectIconKey } from './subjectIconKey';

export { resolveSubjectIconKey, type SubjectIconKey } from './subjectIconKey';

export function renderSubjectIcon(name: string | undefined, color: string, size = 17): React.ReactNode {
  const key = resolveSubjectIconKey(name);
  const props = { size, color, strokeWidth: 1.85 };
  switch (key) {
    case 'math':
      return React.createElement(Calculator, props);
    case 'physics':
      return React.createElement(Atom, props);
    case 'chemistry':
      return React.createElement(FlaskConical, props);
    case 'biology':
      return React.createElement(Leaf, props);
    case 'english':
      return React.createElement(Globe, props);
    case 'indonesian':
      return React.createElement(Languages, props);
    case 'history':
      return React.createElement(Landmark, props);
    case 'art':
      return React.createElement(Palette, props);
    case 'tech':
      return React.createElement(Cpu, props);
    case 'sport':
      return React.createElement(Activity, props);
    default:
      return React.createElement(BookOpen, props);
  }
}
