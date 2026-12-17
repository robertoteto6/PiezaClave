(() => {
  const audit = window.abs008Early = { faults: [], tasks: [], observers: [] };
  const entry = (kind, message) => audit.faults.push({kind,message:String(message),ms:performance.now()});
  addEventListener('error', event => {
    if (event.message) entry('js-error', event.message + ' ' + event.filename + ':' + event.lineno);
    else entry('resource-error', event.target?.currentSrc || event.target?.src || event.target?.href || 'unknown');
  }, true);
  addEventListener('unhandledrejection', event => entry('js-rejection', event.reason?.stack || event.reason));
  const original = console.error;
  console.error = function (...args) {
    entry('console-error',args.map(String).join(' '));
    return Reflect.apply(original,this,args);
  };
  for (const kind of ['webglcontextcreationerror','webglcontextlost','webglcontextrestored']) {
    document.addEventListener(kind, event => {
      if (event.target?.isConnected) entry(kind,event.statusMessage || 'canvas');
    }, true);
  }
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    const consume = list => {
      for (const e of list) audit.tasks.push({start:e.startTime,duration:e.duration});
    };
    const observer = new PerformanceObserver(list => consume(list.getEntries()));
    observer.observe({type:'longtask',buffered:true});
    audit.observers.push(observer);
    audit.flush = () => consume(observer.takeRecords());
  }
})();
