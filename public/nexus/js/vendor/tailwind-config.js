tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Plus Jakarta Sans"', 'Roboto', 'system-ui', '-apple-system', 'sans-serif'],
            mono: ['"Fira Code"', 'Consolas', 'monospace'],
            pixel: ['"Press Start 2P"', 'monospace'],
          },
          colors: {
            cyber: {
              bg: '#1a1033',
              card: '#251a47',
              cardHover: '#2e2159',
              border: '#4a3a85',
              accent: '#ff5fa8',
              neonGreen: '#10b981',
              neonPurple: '#a855f7',
            },
            emerald: {
              400: '#34d399',
              500: '#10b981',
              600: '#00c282',
              700: '#01875f',
            },
            slate: {
              50: '#f8fafc',
              800: '#251a47',
              900: '#1a1033',
              950: '#120a26',
            }
          }
        }
      }
    }
