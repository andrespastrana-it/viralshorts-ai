import React from 'react';
import { AppStep } from '../types';
import { Tooltip } from './Tooltip';

interface Props {
  currentStep: AppStep;
}

const steps = [
  { 
    id: AppStep.IDEA, 
    label: 'Concept', 
    desc: 'Gemini 3 Flash analyzes your topic to create a viral hook.' 
  },
  { 
    id: AppStep.SCRIPTING, 
    label: 'Script', 
    desc: 'Review the visual prompt for Veo and the audio script for TTS.' 
  },
  { 
    id: AppStep.GENERATING, 
    label: 'Production', 
    desc: 'Veo 3.1 generates video (720p) while Gemini TTS creates audio.' 
  },
  { 
    id: AppStep.RESULT, 
    label: 'Viral Ready', 
    desc: 'Download your assets and edit them together.' 
  },
];

export const StepIndicator: React.FC<Props> = ({ currentStep }) => {
  const currentIndex = steps.findIndex(s => s.id === currentStep);

  return (
    <div className="flex items-center justify-center space-x-2 md:space-x-4 mb-8 w-full max-w-2xl mx-auto">
      {steps.map((step, idx) => {
        const isActive = idx === currentIndex;
        const isCompleted = idx < currentIndex;
        
        return (
          <Tooltip key={step.id} content={step.desc} position="bottom">
            <div className="flex items-center cursor-help">
              <div 
                className={`
                  flex items-center justify-center w-8 h-8 rounded-full border-2 text-xs font-bold transition-all duration-300
                  ${isActive ? 'border-brand-accent bg-brand-accent text-white shadow-[0_0_15px_rgba(255,0,51,0.6)]' : ''}
                  ${isCompleted ? 'border-green-500 bg-green-500 text-white' : ''}
                  ${!isActive && !isCompleted ? 'border-gray-600 text-gray-500 bg-transparent' : ''}
                `}
              >
                {isCompleted ? '✓' : idx + 1}
              </div>
              <span className={`ml-2 text-xs font-medium hidden md:block ${isActive ? 'text-white' : 'text-gray-500'}`}>
                {step.label}
              </span>
              {idx < steps.length - 1 && (
                <div className={`w-8 h-0.5 ml-2 md:ml-4 transition-colors duration-300 ${idx < currentIndex ? 'bg-green-500' : 'bg-gray-700'}`} />
              )}
            </div>
          </Tooltip>
        );
      })}
    </div>
  );
};