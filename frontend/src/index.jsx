import React from 'react';
import ReactDOM from 'react-dom/client';
import { ChakraProvider, extendTheme } from '@chakra-ui/react';
import App from './App';

const theme = extendTheme({
  config: {
    initialColorMode: 'light',
    useSystemColorMode: false,
  },
  colors: {
    pink: {
      50: '#FFE5F0',
      100: '#FFB8D9',
      200: '#FF8AC2',
      300: '#FF5CAB',
      400: '#FF2E94',
      500: '#FF007D',
      600: '#CC0064',
      700: '#99004B',
      800: '#660032',
      900: '#330019',
    },
    cream: {
      50: '#FFFAF5',
      100: '#FFF5EB',
      200: '#FFEBD6',
      300: '#FFE0C2',
      400: '#FFD6AD',
      500: '#FFCB99',
      600: '#CCA27A',
      700: '#99795C',
      800: '#66513D',
      900: '#33281F',
    },
  },
  fonts: {
    heading: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    body: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  styles: {
    global: {
      'html, body': {
        fontFamily: 'body',
        lineHeight: 'tall',
        color: 'gray.800',
      },
      '*': {
        boxSizing: 'border-box',
      },
    },
  },
  components: {
    Button: {
      defaultProps: {
        colorScheme: 'pink',
      },
    },
    Badge: {
      defaultProps: {
        colorScheme: 'pink',
      },
    },
  },
});

const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(
  <React.StrictMode>
    <ChakraProvider theme={theme}>
      <App />
    </ChakraProvider>
  </React.StrictMode>
);