const fs = require('fs');

function fixAdminDashboard() {
  let content = fs.readFileSync('src/pages/AdminDashboard.jsx', 'utf8');

  // Fix aside className
  content = content.replace(
    /w-20 overflow-visible m-4 h-\[calc\(100vh-2rem\)\] rounded-3xl bg-\[#0f172a\]\/80 backdrop-blur-3xl border border-white\/10 shadow-\[0_8px_30px_rgb\(0,0,0,0\.5\)\]/g,
    'w-[72px] overflow-visible m-4 h-[calc(100vh-2rem)] rounded-[36px] bg-gradient-to-b from-[#1e293b]/90 to-[#0f172a]/90 backdrop-blur-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.3)]'
  );

  // Fix sidebar content spacing
  content = content.replace(
    /<div className={`flex-1 py-4 space-y-4 \${sidebarCollapsed \? 'overflow-visible' : 'overflow-hidden'}`}>\s*\{SIDEBAR_MENU\.map\(\(group, idx\) => \(\s*<div key=\{idx\} className=\{sidebarCollapsed \? 'px-2' : 'px-4'\}>\s*\{sidebarCollapsed\s*\?\s*idx > 0 && <div className="mb-3 border-t border-primary-800\/40" \/>/g,
    `<div className={\`flex-1 \${sidebarCollapsed ? 'py-3 space-y-2 overflow-visible' : 'py-4 space-y-4 overflow-hidden'}\`}>
          {SIDEBAR_MENU.map((group, idx) => (
            <div key={idx} className={sidebarCollapsed ? 'px-1' : 'px-4'}>
              {sidebarCollapsed
                ? idx > 0 && <div className="my-1.5 border-t border-white/10 mx-2" />`
  );

  // Fix AdminNavItem sizing & icon
  content = content.replace(
    /<button\s*onClick=\{onClick\}\s*className={`flex w-full items-center rounded-lg px-2 py-2 text-sm font-medium transition-colors \${/g,
    `<button
        onClick={onClick}
        className={\`flex w-full items-center rounded-2xl text-sm font-medium transition-colors \${`
  );
  content = content.replace(
    /collapsed \? 'justify-center' : 'justify-between'/g,
    `collapsed ? 'py-1 justify-center' : 'px-2 py-2 justify-between'`
  );
  content = content.replace(
    /group-hover\/dock:scale-\[1\.4\] group-hover\/dock:-translate-y-2 h-10 w-10 rounded-2xl/g,
    'group-hover/dock:scale-[1.15] group-hover/dock:-translate-y-1 h-[42px] w-[42px] rounded-full'
  );

  // Fix Identity block spacing
  content = content.replace(
    /<div className={`border-t \${sidebarCollapsed \? 'border-white\/10' : 'border-primary-800'} p-4`}>\s*<div className={`mb-3 flex items-center \${sidebarCollapsed \? 'justify-center' : 'gap-3 px-2'}`}/g,
    `<div className={\`border-t \${sidebarCollapsed ? 'border-white/10 p-3' : 'border-primary-800 p-4'}\`}>
          <div className={\`flex items-center \${sidebarCollapsed ? 'justify-center mb-2' : 'gap-3 px-2 mb-3'}\``
  );
  content = content.replace(
    /<button\s*onClick=\{async \(\) => \{ await logout\(\); navigate\('\/'\); \}\}\s*title=\{sidebarCollapsed \? 'Log out' : undefined\}\s*className={`flex w-full items-center rounded-lg px-2 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors \${sidebarCollapsed \? 'justify-center' : 'gap-3'}`}\s*>\s*<svg className="h-4 w-4 shrink-0 text-slate-500"/g,
    `<button
            onClick={async () => { await logout(); navigate('/'); }}
            title={sidebarCollapsed ? 'Log out' : undefined}
            className={\`flex w-full items-center rounded-2xl text-sm font-medium transition-colors \${sidebarCollapsed ? 'justify-center py-2 text-rose-400 hover:bg-white/10' : 'gap-3 px-2 py-2 text-slate-300 hover:bg-slate-800 hover:text-white'}\`}
          >
            <svg className="h-5 w-5 shrink-0"`
  );

  fs.writeFileSync('src/pages/AdminDashboard.jsx', content);
}

function fixUserDashboard() {
  let content = fs.readFileSync('src/pages/UserDashboard.jsx', 'utf8');

  // Fix aside className
  content = content.replace(
    /w-20 overflow-visible m-4 h-\[calc\(100vh-2rem\)\] rounded-3xl bg-\[#0f172a\]\/80 backdrop-blur-3xl border border-white\/10 shadow-\[0_8px_30px_rgb\(0,0,0,0\.5\)\]/g,
    'w-[72px] overflow-visible m-4 h-[calc(100vh-2rem)] rounded-[36px] bg-gradient-to-b from-[#1e293b]/90 to-[#0f172a]/90 backdrop-blur-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.3)]'
  );

  content = content.replace(
    /<div className={`flex-1 py-4 space-y-4 \${sidebarCollapsed \? 'overflow-visible' : 'overflow-hidden'}`}>\s*<div className=\{sidebarCollapsed \? 'px-2' : 'px-4'\}>/g,
    `<div className={\`flex-1 \${sidebarCollapsed ? 'py-3 space-y-2 overflow-visible' : 'py-4 space-y-4 overflow-hidden'}\`}>
          <div className={sidebarCollapsed ? 'px-1' : 'px-4'}>`
  );

  content = content.replace(
    /<button\s*onClick=\{onClick\}\s*className={`flex w-full items-center rounded-lg px-2 py-2 text-sm font-medium transition-colors \${/g,
    `<button
        onClick={onClick}
        className={\`flex w-full items-center rounded-2xl text-sm font-medium transition-colors \${`
  );
  content = content.replace(
    /collapsed \? 'justify-center' : 'justify-between'/g,
    `collapsed ? 'py-1 justify-center' : 'px-2 py-2 justify-between'`
  );
  content = content.replace(
    /group-hover\/dock:scale-\[1\.4\] group-hover\/dock:-translate-y-2 h-10 w-10 rounded-2xl/g,
    'group-hover/dock:scale-[1.15] group-hover/dock:-translate-y-1 h-[42px] w-[42px] rounded-full'
  );
  
  content = content.replace(
    /<div className={`border-t \${sidebarCollapsed \? 'border-white\/10' : 'border-primary-800'} p-4`}>\s*<Link to="\/" className={`flex w-full items-center rounded-lg px-2 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors \${sidebarCollapsed \? 'justify-center' : 'gap-3'}`}>\s*<svg className="h-4 w-4 shrink-0 text-slate-500"/g,
    `<div className={\`border-t \${sidebarCollapsed ? 'border-white/10 p-3' : 'border-primary-800 p-4'}\`}>
          <Link to="/" className={\`flex w-full items-center rounded-2xl text-sm font-medium transition-colors \${sidebarCollapsed ? 'justify-center py-2 text-rose-400 hover:bg-white/10' : 'gap-3 px-2 py-2 text-slate-300 hover:bg-slate-800 hover:text-white'}\`}>
            <svg className="h-5 w-5 shrink-0"`
  );

  fs.writeFileSync('src/pages/UserDashboard.jsx', content);
}

function fixProviderDashboard() {
  let content = fs.readFileSync('src/pages/ProviderDashboard.jsx', 'utf8');

  // Fix aside className
  content = content.replace(
    /w-20 overflow-visible m-4 h-\[calc\(100vh-2rem\)\] rounded-3xl bg-\[#0f172a\]\/80 backdrop-blur-3xl border border-white\/10 shadow-\[0_8px_30px_rgb\(0,0,0,0\.5\)\]/g,
    'w-[72px] overflow-visible m-4 h-[calc(100vh-2rem)] rounded-[36px] bg-gradient-to-b from-[#1e293b]/90 to-[#0f172a]/90 backdrop-blur-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.3)]'
  );

  content = content.replace(
    /<nav className={`flex-1 p-3 space-y-0\.5 \${sidebarCollapsed \? 'overflow-visible' : 'overflow-hidden'}`}/g,
    `<nav className={\`flex-1 \${sidebarCollapsed ? 'px-1 py-3' : 'p-3'} space-y-0.5 \${sidebarCollapsed ? 'overflow-visible' : 'overflow-hidden'}\`}`
  );

  content = content.replace(
    /className={`relative w-full flex items-center rounded-xl py-2\.5 text-sm font-semibold transition-colors \${/g,
    `className={\`relative w-full flex items-center rounded-2xl text-sm font-semibold transition-colors \${`
  );
  content = content.replace(
    /collapsed \? 'justify-center px-2' : 'gap-3 px-4'/g,
    `collapsed ? 'justify-center py-1' : 'gap-3 px-4 py-2.5'`
  );
  content = content.replace(
    /group-hover\/dock:scale-\[1\.4\] group-hover\/dock:-translate-y-2 h-10 w-10 rounded-2xl/g,
    'group-hover/dock:scale-[1.15] group-hover/dock:-translate-y-1 h-[42px] w-[42px] rounded-full'
  );

  content = content.replace(
    /<div className={`border-t border-white\/5 p-4 space-y-3 \${sidebarCollapsed \? 'items-center overflow-visible' : ''}`}>\s*<div className={`flex items-center \${sidebarCollapsed \? 'justify-center' : 'gap-3'}`}/g,
    `<div className={\`border-t border-white/5 \${sidebarCollapsed ? 'p-3 space-y-2 items-center overflow-visible' : 'p-4 space-y-3'}\`}>
          <div className={\`flex items-center \${sidebarCollapsed ? 'justify-center' : 'gap-3'}\``
  );
  content = content.replace(
    /<button\s*onClick=\{signOut\}\s*title=\{sidebarCollapsed \? 'Log out' : undefined\}\s*className={`w-full flex items-center rounded-xl border border-white\/10 px-4 py-2\.5 text-sm font-semibold text-slate-300 hover:bg-white\/5 hover:text-white transition-colors \${sidebarCollapsed \? 'justify-center' : 'justify-center gap-2'}`}\s*>\s*<svg className="h-4 w-4 shrink-0"/g,
    `<button
            onClick={signOut}
            title={sidebarCollapsed ? 'Log out' : undefined}
            className={\`w-full flex items-center rounded-2xl font-semibold transition-colors \${sidebarCollapsed ? 'justify-center py-2 text-rose-400 hover:bg-white/10' : 'px-4 py-2.5 text-sm border border-white/10 text-slate-300 hover:bg-white/5 hover:text-white justify-center gap-2'}\`}
          >
            <svg className="h-5 w-5 shrink-0"`
  );

  fs.writeFileSync('src/pages/ProviderDashboard.jsx', content);
}

fixAdminDashboard();
fixUserDashboard();
fixProviderDashboard();

console.log('Fixed dashboards');
