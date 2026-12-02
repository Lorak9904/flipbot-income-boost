
import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{js,jsx,ts,tsx}",
		"./components/**/*.{js,jsx,ts,tsx}",
		"./app/**/*.{js,jsx,ts,tsx}",
		"./src/**/*.{js,jsx,ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
		extend: {
			colors: {
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				control: 'hsl(var(--control))',
				header: 'hsl(var(--header))',
				preview: 'hsl(var(--preview))',
				inverse: 'hsl(var(--inverse))',
				clay: 'hsl(var(--clay))',
				terracotta: 'hsl(var(--terracotta))',
				confirmed: 'hsl(var(--confirmed))',
				'confirmed-surface': 'hsl(var(--confirmed-surface))',
				attention: 'hsl(var(--attention))',
				'attention-surface': 'hsl(var(--attention-surface))',
				'error-surface': 'hsl(var(--error-surface))',
				'neutral-status': 'hsl(var(--neutral-status))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				},
				flipbot: {
					teal: '#0EA5E9',
					'teal-light': '#38BDF8',
					purple: '#8B5CF6',
					'purple-light': '#A78BFA',
					orange: '#F97316',
					'orange-light': '#FB923C',
					lightgray: '#F1F1F1',
					gray: '#8E9196',
					green: '#10B981',
					'green-light': '#34D399',
				},
			},
			fontFamily: {
				sans: ['Inter', 'sans-serif'],
				heading: ['Inter', 'sans-serif'],
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			keyframes: {
				'accordion-down': {
					from: {
						height: '0'
					},
					to: {
						height: 'var(--radix-accordion-content-height)'
					}
				},
				'accordion-up': {
					from: {
						height: 'var(--radix-accordion-content-height)'
					},
					to: {
						height: '0'
					}
				},
				'fade-in': {
					'0%': {
						opacity: '0',
						transform: 'translateY(10px)'
					},
					'100%': {
						opacity: '1',
						transform: 'translateY(0)'
					}
				},
				'fade-out': {
					'0%': {
						opacity: '1',
						transform: 'translateY(0)'
					},
					'100%': {
						opacity: '0',
						transform: 'translateY(10px)'
					}
				},
				'bounce-light': {
					'0%, 100%': {
						transform: 'translateY(0)'
					},
					'50%': {
						transform: 'translateY(-5px)'
					}
				},
				'scale-in': {
					'0%': {
						opacity: '0',
						transform: 'scale(0.95)'
					},
					'100%': {
						opacity: '1',
						transform: 'scale(1)'
					}
				}
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'fade-in': 'fade-in 0.5s ease-out',
				'fade-out': 'fade-out 0.5s ease-out',
				'bounce-light': 'bounce-light 2s infinite',
				'scale-in': 'scale-in 0.3s ease-out',
			},
			backgroundImage: {
				'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
				'marketing-radial': 'radial-gradient(circle at 18% 16%, rgba(124, 58, 237, 0.16) 0, transparent 36%), radial-gradient(circle at 84% 28%, rgba(6, 182, 212, 0.12) 0, transparent 34%), linear-gradient(135deg, #09090b 0%, #080d12 58%, #071114 100%)',
				'gradient-card': 'linear-gradient(225deg, #FFE29F 0%, #FFA99F 48%, #FF719A 100%)',
				'gradient-primary': 'linear-gradient(to right, #0EA5E9, #38BDF8)',
				'gradient-secondary': 'linear-gradient(to right, #0EA5E9, #8B5CF6)',
				'gradient-accent': 'linear-gradient(to right, #F97316, #FB923C)',
				'gradient-success': 'linear-gradient(to right, #10B981, #34D399)',
			}
		}
	},
	plugins: [tailwindcssAnimate],
} satisfies Config;
