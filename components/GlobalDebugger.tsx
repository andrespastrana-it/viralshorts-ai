import React, { Component, ReactNode } from 'react';

interface ErrorLog {
  id: string;
  message: string;
  stack?: string;
  timestamp: number;
  type: 'UI' | 'NETWORK' | 'PROMISE' | 'CONSOLE' | 'UNKNOWN';
}

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errors: ErrorLog[];
  isOpen: boolean;
}

export class GlobalDebugger extends Component<Props, State> {
  private originalConsoleError: ((...args: any[]) => void) | null = null;

  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errors: [], isOpen: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.addError({
      message: error.message,
      stack: errorInfo.componentStack || error.stack,
      type: 'UI'
    });
  }

  componentDidMount() {
    window.addEventListener('error', this.handleWindowError);
    window.addEventListener('unhandledrejection', this.handlePromiseRejection);
    this.interceptConsoleError();
  }

  componentWillUnmount() {
    window.removeEventListener('error', this.handleWindowError);
    window.removeEventListener('unhandledrejection', this.handlePromiseRejection);
    this.restoreConsoleError();
  }

  interceptConsoleError = () => {
    this.originalConsoleError = console.error;
    console.error = (...args: any[]) => {
      // Always log to the actual browser console so we don't hide info
      if (this.originalConsoleError) {
        this.originalConsoleError.apply(console, args);
      }

      // Process arguments to find the meaningful error message
      const messageParts = args.map(arg => {
        if (arg instanceof Error) return arg.message;
        if (typeof arg === 'object') {
           // Handle Google GenAI Error Format specifically
           if (arg.error && arg.error.message) {
             return `API Error: ${arg.error.message} (Code: ${arg.error.code})`;
           }
           // Handle generic objects
           try {
             return JSON.stringify(arg, null, 2);
           } catch (e) {
             return '[Circular Object]';
           }
        }
        return String(arg);
      });

      const message = messageParts.join(' ');
      const stack = args.find(arg => arg instanceof Error)?.stack;

      // Filter out React's own error logging which essentially duplicates the exception
      if (message.includes('The above error occurred in the') || message.includes('React will try to recreate this component')) {
          return;
      }

      this.addError({
        message,
        stack,
        type: 'CONSOLE'
      });
    };
  };

  restoreConsoleError = () => {
    if (this.originalConsoleError) {
      console.error = this.originalConsoleError;
    }
  };

  handleWindowError = (event: ErrorEvent) => {
    this.addError({
      message: event.message,
      stack: event.error?.stack,
      type: 'UNKNOWN'
    });
  };

  handlePromiseRejection = (event: PromiseRejectionEvent) => {
    let message = 'Unhandled Promise Rejection';
    let stack = undefined;
    
    if (event.reason instanceof Error) {
        message = event.reason.message;
        stack = event.reason.stack;
    } else if (typeof event.reason === 'string') {
        message = event.reason;
    } else if (event.reason && typeof event.reason === 'object') {
        // Handle Google GenAI Rejection Object
        if (event.reason.error && event.reason.error.message) {
            message = `API Error: ${event.reason.error.message}`;
        } else {
             try {
                message = JSON.stringify(event.reason);
            } catch(e) {
                message = 'Circular Object or Unknown Error';
            }
        }
    }

    this.addError({
      message,
      stack,
      type: 'PROMISE'
    });
  };

  addError = (error: { message: string, stack?: string, type: ErrorLog['type'] }) => {
    // Avoid duplicates if they happen rapidly
    const isDuplicate = this.state.errors.some(e => e.message === error.message && Date.now() - e.timestamp < 1000);
    if (isDuplicate) return;

    const newError: ErrorLog = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      ...error
    };
    
    this.setState(prev => ({
      errors: [newError, ...prev.errors],
      isOpen: true // Auto open on error
    }));
  };

  togglePanel = () => {
    this.setState(prev => ({ isOpen: !prev.isOpen }));
  };

  clearErrors = () => {
    this.setState({ errors: [], hasError: false, isOpen: false });
  };

  render() {
    const { errors, isOpen, hasError } = this.state;
    
    return (
      <>
        {hasError ? (
           <div className="min-h-screen flex items-center justify-center bg-[#0F0F0F] text-white p-10 font-sans">
             <div className="text-center max-w-lg">
               <div className="text-6xl mb-6">💥</div>
               <h1 className="text-4xl font-bold text-red-500 mb-4 tracking-tight">System Critical</h1>
               <p className="text-gray-400 mb-8 text-lg">The application encountered a fatal error and could not recover.</p>
               <button 
                 onClick={() => window.location.reload()} 
                 className="px-8 py-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl font-bold transition-all"
               >
                 Reboot System
               </button>
             </div>
           </div>
        ) : (
          this.props.children
        )}

        {errors.length > 0 && (
          <div className="fixed bottom-6 right-6 z-[9999] flex flex-col items-end font-sans">
            {isOpen && (
               <div className="w-[600px] max-w-[90vw] bg-[#1a1a1a]/95 backdrop-blur-xl border border-red-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[60vh] mb-4 animate-fade-in origin-bottom-right">
                 <div className="p-4 border-b border-white/5 flex justify-between items-center bg-red-500/10">
                   <div className="flex items-center gap-2">
                     <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                     <h3 className="font-bold text-red-400 uppercase tracking-widest text-xs">
                       Live Debugger
                     </h3>
                   </div>
                   <div className="flex items-center gap-3">
                     <span className="text-xs text-gray-500">{errors.length} events</span>
                     <button onClick={this.clearErrors} className="text-xs text-gray-400 hover:text-white uppercase font-bold tracking-wider hover:underline">Clear</button>
                   </div>
                 </div>

                 <div className="p-0 overflow-y-auto custom-scrollbar flex-1">
                   {errors.map((err, i) => (
                     <div key={err.id} className={`p-4 border-b border-white/5 ${i % 2 === 0 ? 'bg-white/[0.02]' : ''} hover:bg-white/5 transition-colors group`}>
                       <div className="flex justify-between items-start mb-2">
                         <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            err.type === 'UI' ? 'bg-purple-500/20 text-purple-400' :
                            err.type === 'PROMISE' ? 'bg-yellow-500/20 text-yellow-400' :
                            err.type === 'CONSOLE' ? 'bg-blue-500/20 text-blue-400' :
                            'bg-red-500/20 text-red-400'
                         }`}>
                           {err.type}
                         </span>
                         <span className="text-gray-600 text-xs font-mono">{new Date(err.timestamp).toLocaleTimeString()}</span>
                       </div>
                       <div className="text-gray-200 text-sm font-medium mb-2 break-words whitespace-pre-wrap">{err.message}</div>
                       {err.stack && (
                         <div className="relative">
                            <pre className="text-[10px] text-gray-500 overflow-x-auto p-3 bg-black/40 rounded-lg font-mono border border-white/5">
                            {err.stack.split('\n').map((line, j) => (
                                <div key={j} className="whitespace-pre">{line.trim()}</div>
                            ))}
                            </pre>
                         </div>
                       )}
                     </div>
                   ))}
                 </div>
               </div>
            )}

            <button 
              onClick={this.togglePanel}
              className={`
                flex items-center gap-3 px-5 py-3 rounded-full font-bold shadow-2xl transition-all transform hover:scale-105 active:scale-95 border
                ${isOpen 
                    ? 'bg-gray-800 text-gray-400 border-white/10' 
                    : 'bg-red-600 text-white border-red-400 animate-pulse shadow-[0_0_20px_rgba(220,38,38,0.5)]'
                }
              `}
            >
              <span className="text-lg">🐞</span>
              {(!isOpen) && <span className="text-sm">Bug Detected</span>}
              <span className="bg-black/30 px-2 py-0.5 rounded text-xs min-w-[20px] text-center">{errors.length}</span>
              {isOpen ? (
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
              ) : (
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" /></svg>
              )}
            </button>
          </div>
        )}
      </>
    );
  }
}