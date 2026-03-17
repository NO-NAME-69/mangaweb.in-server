import React, { useRef, useEffect } from 'react';

export const AdsterraBanner = () => {
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!wrapperRef.current) return;

    // Exact srcdoc contents from previous successful test
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>body{margin:0;padding:0;display:flex;justify-content:center;align-items:center;height:100vh;background:transparent;}</style>
        </head>
        <body>
          <script async="async" data-cfasync="false" src="https://pl28621994.effectivegatecpm.com/63be293d835b2f076d1121fbe7d9ddd7/invoke.js"><\/script>
          <div id="container-63be293d835b2f076d1121fbe7d9ddd7"></div>
        </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';
    iframe.setAttribute('scrolling', 'no');
    iframe.loading = 'lazy';
    iframe.srcdoc = htmlContent;

    wrapperRef.current.innerHTML = '';
    wrapperRef.current.appendChild(iframe);

    return () => { if (wrapperRef.current) wrapperRef.current.innerHTML = ''; };
  }, []);

  // Strict sizing containment to prevent infinite scroll layout jumping
  return (
    <div className="flex justify-center items-center my-6 w-full mx-auto h-[250px] sm:h-[90px] overflow-hidden bg-gray-100 dark:bg-zinc-800/20 rounded-lg contain-strict" style={{ contain: 'strict' }}>
      <div ref={wrapperRef} className="w-full h-full flex justify-center items-center overflow-hidden"></div>
    </div>
  );
};
