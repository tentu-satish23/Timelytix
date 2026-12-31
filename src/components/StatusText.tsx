import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface StatusTextProps {
  status: string;
}

export function StatusText({ status }: StatusTextProps) {
  switch (status) {
    case 'Approved':
    case 'Confirmed':
    case 'Available':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Pending':
    case 'Recommended':
    case 'Modified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          {status === 'Recommended' ? (
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          ) : (
            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          )}
          <span>{status}</span>
        </span>
      );
    case 'Rescheduled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <CalendarClock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Rejected':
    case 'Unresolved':
    case 'Busy':
    case 'On Leave':
    case 'Revoked':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
          {status === 'Unresolved' ? (
            <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
          ) : (
            <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
          )}
          <span>{status}</span>
        </span>
      );
    case 'Not Provisioned':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>{status}</span>
        </span>
      );
    default:
      return (
        <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
          {status}
        </span>
      );
  }
}
