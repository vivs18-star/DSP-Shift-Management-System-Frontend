import { round } from 'lodash';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx,css}',
    './src/stories/**/*.{js,ts,jsx,tsx,css}'
  ],
  theme: {
    extend: {
      colors: {
        /* `primary` comes from figma-tokens.css @theme → var(--primary) */
        primarylight: 'var(--primary-light)',
        Gray: '#D1D5DC',
        blackdark: '#101828',
        blackdarklight: '#1E2939',
        blacklight: '#4A5565',
        green: '#05DF72',
        greendark: '#00C950',
        greendarked: '#00A63E',
        greenlight: '#D2FFE4',
        bluelight: '#51A2FF',
        Graydark: '#364153',
        Graylight: '#99A1AF',
        Blue: '#1447E6',
        red: '#FF513F',
        reddark: '#FB2C36',
        reddarklight: '#E7000B',
        redlight: '#FFE5E6',
        headerbg: 'var(--background)',
        mainbg: 'var(--background)',
        authenticationbg: 'var(--background)',
        Graymediumdark: 'var(--border)',
        'lightblue-100': '#EFF6FF',
        'lightblue-300': '#BEDBFF',
        'Gray-400': '#6A7282',
        'Gray-300': '#F3F4F6',
        'Gray-200': '#999999',
        'Gray-50': '#F0F0F0',
        'Gray-10': '#F9FAFB',
        'Green-50': '#F0FDF4',
        'Green-100': '#DCFCE7',
        'Green-200': '#B9F8CF',
        'Green-500': '#008236',
        'Green-800': '#065F46',
        'Green-700': '#047857',
        'Blue-100': '#E8F9FF',
        purple: '#9810FA',
        purplelight: '#F3E8FF',
        invited: 'var(--invited, #1e88e5)',
        invitedlight: '#E3F2FD',

        // new variables
        brand100: 'var(--brand100)',
        brand200: 'var(--brand200)',
        brand300: 'var(--brand300)',
        brand400: 'var(--brand400)',
        brand500: 'var(--brand500)',
        base50: 'var(--base50)',
        base100: 'var(--base100)',
        base200: 'var(--base200)',
        base300: 'var(--base300)',
        base400: 'var(--base400)',
        base500: 'var(--base500)',
        base950: 'var(--base950)',
        lightBorder: 'var(--lightBorder)',
        mediumDarkBorder: 'var(--mediumDarkBorder)',
        grey100: 'var(--grey100)',
        grey200: 'var(--grey200)',
        grey300: 'var(--grey300)',
        grey400: 'var(--grey400)',
        grey500: 'var(--grey500)',
        success500: 'var(--success500)',
        success600: 'var(--success600)',
        success700: 'var(--success700)',
        success600: 'var(--success600)',
        error600: 'var(--error600)'
      },
      screens: {
        xs: '400px'
      },
      fontSize: {
        '10px': '10px',
        '11px': '11px',
        '13px': '13px',
        '15px': '15px',
        '32px': '32px',
        '28px': '28px',
        '44px': '44px',
        '17px': '17px',
        '26px': '26px'
      },
      fontFamily: {
        Poppins: ['Poppins']
      },
      borderRadius: {
        '10px': '10px',
        '14px': '14px',
        '20px': '20px'
      },
      lineHeight: {
        '18px': '18px',
        '22px': '22px'
      },
      padding: {
        '50px': '50px',
        '15px': '15px',
        '5px': '5px'
      },
      margin: {
        '78px': '78px'
      },
      width: {
        '18px': '18px',
        '50px': '50px',
        '135px': '135px',
        '270px': '270px',
        '78px': '78px',
        '180px': '180px'
      },
      height: {
        '18px': '18px',
        '180px': '180px',
        '68px': '68px',
        '50px': '50px',
        '150px': '150px'
      },
      maxWidth: {
        '700px': '700px',
        '482px': '482px',
        '600px': '600px',
        '655px': '655px'
      },
      minWidth: {
        '50px': '50px'
      },
      minHeight: {
        '50px': '50px'
      },
      borderWidth: {
        '3px': '3px',
        '5px': '5px',
        '12px': '12px'
      },
      animation: {
        skeleton: 'skeleton 1500ms linear 2s infinite',
        starfloat: 'starfloat 60s linear infinite',
        movetext: 'movetext 10s linear infinite',
        rotate360: 'rotate360 2s linear infinite'
      },
      keyframes: {
        skeleton: {
          '0%': { left: '-20%' },
          '100%': { left: '120%' }
        },
        starfloat: {
          '0%': { transform: 'translateY(-10vh)' },
          '100%': { transform: 'translateY(110vh)' }
        },
        movetext: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' }
        },
        rotate360: {
          '0%': { transform: 'totate(0%)' },
          '100%': { transform: 'totate(360%)' }
        }
      },
      backgroundImage: {
        primarybtn:
          'linear-gradient(307.44deg, var(--primary) 13.15%, color-mix(in srgb, var(--primary) 85%, #000) 85.94%)',
        greenlightgradient: 'linear-gradient(180deg, #F0FDF4 0%, #DCFCE7 100%)',
        greendarkgradient: 'linear-gradient(180deg, #10B981 0%, #059669 100%)',
        notfoundbgimage: 'url(@/assets/images/notfoundbg.png)',
        mobileProfileBg:
          'linear-gradient(307.44deg, #ff9966 13.15%, #e8784a 85.94%)'
      },
      gap: {
        '30px': '30px'
      },
      letterSpacing: {
        '0.28px': '0.28px',
        '0.5px': '0.5px',
        '0.3px': '0.3px'
      },
      boxShadow: {
        dropdown: '0px 0px 24px 0px #0000003F',
        sidebarArrow: '0px 0px 4px 0px #0000001C',
        timedropdown: '0px 1px 20px 2px #d9d9d9',
        sidebardropdown: '0px 0px 15px 1px #f1f1f1',
        rowdropdown: '0px 4px 20px 0px #1111111A',
        newMessageShadow: '0px 4px 4px 0px #00000040'
      }
    }
  },
  plugins: []
};
