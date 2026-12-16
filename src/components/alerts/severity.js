import { AlertOctagon, AlertTriangle, Info } from 'lucide-react';
export const SEVERITY = {
  high: { tone: 'danger', label: 'High', icon: AlertOctagon },
  medium: { tone: 'warn', label: 'Medium', icon: AlertTriangle },
  low: { tone: 'info', label: 'Low', icon: Info },
};
