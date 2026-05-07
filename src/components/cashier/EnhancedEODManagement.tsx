import React from 'react';
import { EODSubmissionForm } from './EODSubmissionForm';

interface EnhancedEODManagementProps {
  onEODComplete?: () => void;
  currentShiftId?: string;
}

export const EnhancedEODManagement: React.FC<EnhancedEODManagementProps> = ({ 
  onEODComplete,
}) => {
  return (
    <div className="space-y-4 p-2">
      <h2 className="text-lg font-bold uppercase">END OF DAY</h2>
      <EODSubmissionForm onSubmit={onEODComplete} />
    </div>
  );
};
