import { ChangeEvent, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { CustomThemeSettings } from '../types/game';
import catCozyTabbyImg from '../assets/images/cat_cozy_tabby_1796773813217.jpg';
import catNeonCyberImg from '../assets/images/cat_neon_cyber_1796773813756.jpg';
import catVoidLoafImg from '../assets/images/cat_void_loaf_1796773812710.jpg';

const LEGACY_WALLPAPER_MAP: Record<string, string> = {
  '/src/assets/images/cat_void_loaf_1796773812710.jpg': catVoidLoafImg,
  '/src/assets/images/cat_cozy_tabby_1796773813217.jpg': catCozyTabbyImg,
  '/src/assets/images/cat_neon_cyber_1796773813756.jpg': catNeonCyberImg,
};

export function resolveWallpaperSrc(src: string | null): string | null {
  if (!src) return null;
  return LEGACY_WALLPAPER_MAP[src] ?? src;
}

interface ThemeStudioPanelProps {
  theme: CustomThemeSettings;
  onChangeTheme: (next: CustomThemeSettings) => void;
  onResetTheme: () => void;
  isDarkSurface: boolean;
  uiAligned: boolean;
  uiSmooth: boolean;
  headingFontClass: string;
  monoClass: string;
  hasTealHeaders?: boolean;
}

const BG_COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Black', hex: '#000000' },
  { label: 'White', hex: '#ffffff' },
  { label: 'Navy', hex: '#0f172a' },
  { label: 'Forest', hex: '#0d1f17' },
  { label: 'Plum', hex: '#1f102e' },
  { label: 'Cream', hex: '#fdf6e3' },
  { label: 'Slate', hex: '#1e293b' },
];

const ACCENT_COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Red', hex: '#dc2626' },
  { label: 'Green', hex: '#10b981' },
  { label: 'Blue', hex: '#0ea5e9' },
  { label: 'Amber', hex: '#f59e0b' },
  { label: 'Violet', hex: '#8b5cf6' },
  { label: 'Pink', hex: '#ec4899' },
];

const CAT_WALLPAPERS: Array<{ id: string; label: string; src: string }> = [
  {
    id: 'void_cat',
    label: 'Void Cat',
    src: catVoidLoafImg,
  },
  {
    id: 'cozy_tabby',
    label: 'Tabby',
    src: catCozyTabbyImg,
  },
  {
    id: 'synth_cat',
    label: 'Synth Cat',
    src: catNeonCyberImg,
  },
];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Empty file.'));
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1280;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch {
          resolve(result);
        }
      };
      img.onerror = () => reject(new Error('Unsupported image.'));
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ThemeStudioPanel({
  theme,
  onChangeTheme,
  onResetTheme,
  isDarkSurface,
  uiAligned,
  uiSmooth,
  headingFontClass,
  monoClass,
  hasTealHeaders = false,
}: ThemeStudioPanelProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const radiusClass = uiSmooth ? 'rounded-md' : 'rounded-none';
  const btnRadiusClass = uiSmooth ? 'rounded' : 'rounded-none';
  const paddingClass = uiAligned ? 'p-4' : 'p-2.5';

  const surfaceClass = isDarkSurface
    ? 'border-zinc-800 bg-zinc-950 text-white'
    : 'border-zinc-300 bg-white text-black';
  const borderMuted = hasTealHeaders
    ? 'border-teal-500/45'
    : isDarkSurface
    ? 'border-zinc-800'
    : 'border-zinc-200';
  const headerAccent = hasTealHeaders
    ? isDarkSurface
      ? 'text-teal-300'
      : 'text-teal-700'
    : '';
  const textMuted = isDarkSurface ? 'text-zinc-400' : 'text-zinc-600';
  const chipIdle = isDarkSurface
    ? 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-600'
    : 'border-zinc-300 bg-zinc-50 text-zinc-800 hover:border-black';
  const chipActive = isDarkSurface
    ? 'border-white bg-white text-black'
    : 'border-black bg-black text-white';

  const hasCustomUpload =
    Boolean(theme.bgImage) &&
    !CAT_WALLPAPERS.some((wp) => wp.src === theme.bgImage);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChangeTheme({ ...theme, bgImage: dataUrl });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to load image.'
      );
    }
  };

  const hasAnyCustomization =
    theme.bgColor !== null ||
    theme.accentColor !== null ||
    theme.bgImage !== null;

  return (
    <section
      id="theme-studio"
      className={`border ${surfaceClass} ${radiusClass} ${paddingClass} flex flex-col gap-3`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className={`flex items-center gap-2 ${headerAccent}`}>
          <Palette className="h-3.5 w-3.5 shrink-0" />
          <h2 className={`text-sm font-semibold ${headingFontClass}`}>
            Theme
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasAnyCustomization && (
            <button
              type="button"
              onClick={onResetTheme}
              className={`flex items-center gap-1 border px-2 py-1 text-xs font-medium whitespace-nowrap ${btnRadiusClass} ${chipIdle}`}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className={`flex items-center gap-1 border px-2 py-1 text-xs font-medium whitespace-nowrap ${btnRadiusClass} ${chipIdle}`}
          >
            <span>{isOpen ? 'Hide' : 'Edit'}</span>
            {isOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className={`flex flex-col gap-4 border-t ${borderMuted} pt-3`}>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium">Background</span>
              <span className={`${monoClass} ${textMuted}`}>
                {theme.bgColor ? theme.bgColor.toUpperCase() : 'Default'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeTheme({ ...theme, bgColor: null })}
                className={`border px-2 py-1 text-xs font-medium transition-colors ${btnRadiusClass} ${
                  theme.bgColor === null ? chipActive : chipIdle
                }`}
              >
                Default
              </button>
              {BG_COLOR_PRESETS.map((preset) => {
                const selected =
                  theme.bgColor?.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={preset.label}
                    aria-label={`Background ${preset.label}`}
                    onClick={() =>
                      onChangeTheme({ ...theme, bgColor: preset.hex })
                    }
                    className={`flex items-center gap-1.5 border px-2 py-1 text-xs transition-colors ${btnRadiusClass} ${
                      selected ? chipActive : chipIdle
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 border border-zinc-500/60"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="hidden sm:inline">{preset.label}</span>
                  </button>
                );
              })}
              <label
                className={`flex cursor-pointer items-center gap-1 border px-2 py-1 text-xs ${btnRadiusClass} ${chipIdle}`}
              >
                <input
                  type="color"
                  aria-label="Custom background color"
                  value={theme.bgColor ?? (isDarkSurface ? '#000000' : '#ffffff')}
                  onChange={(e) =>
                    onChangeTheme({ ...theme, bgColor: e.target.value })
                  }
                  className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                />
                <span>Pick</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium">Accent</span>
              <span className={`${monoClass} ${textMuted}`}>
                {theme.accentColor ? theme.accentColor.toUpperCase() : 'Default'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeTheme({ ...theme, accentColor: null })}
                className={`border px-2 py-1 text-xs font-medium transition-colors ${btnRadiusClass} ${
                  theme.accentColor === null ? chipActive : chipIdle
                }`}
              >
                Default
              </button>
              {ACCENT_COLOR_PRESETS.map((preset) => {
                const selected =
                  theme.accentColor?.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={preset.label}
                    aria-label={`Accent ${preset.label}`}
                    onClick={() =>
                      onChangeTheme({ ...theme, accentColor: preset.hex })
                    }
                    className={`flex items-center gap-1.5 border px-2 py-1 text-xs transition-colors ${btnRadiusClass} ${
                      selected ? chipActive : chipIdle
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 border border-zinc-500/60"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="hidden sm:inline">{preset.label}</span>
                  </button>
                );
              })}
              <label
                className={`flex cursor-pointer items-center gap-1 border px-2 py-1 text-xs ${btnRadiusClass} ${chipIdle}`}
              >
                <input
                  type="color"
                  aria-label="Custom accent color"
                  value={theme.accentColor ?? '#10b981'}
                  onChange={(e) =>
                    onChangeTheme({ ...theme, accentColor: e.target.value })
                  }
                  className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                />
                <span>Pick</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Wallpaper</span>
              </span>
              <span className={textMuted}>
                {theme.bgImage
                  ? CAT_WALLPAPERS.find((w) => w.src === theme.bgImage)?.label ??
                    'Custom'
                  : 'None'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <button
                type="button"
                onClick={() => onChangeTheme({ ...theme, bgImage: null })}
                className={`flex h-16 items-center justify-center border text-xs font-medium transition-colors ${btnRadiusClass} ${
                  theme.bgImage === null ? chipActive : chipIdle
                }`}
              >
                None
              </button>

              {CAT_WALLPAPERS.map((wp) => {
                const selected = theme.bgImage === wp.src;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => onChangeTheme({ ...theme, bgImage: wp.src })}
                    className={`group relative h-16 overflow-hidden border text-left transition-colors ${btnRadiusClass} ${
                      selected
                        ? 'ring-2 ring-amber-400 border-amber-400'
                        : isDarkSurface
                        ? 'border-zinc-700 hover:border-zinc-400'
                        : 'border-zinc-300 hover:border-black'
                    }`}
                  >
                    <img
                      src={wp.src}
                      alt={wp.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white">
                      {wp.label}
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`relative flex h-16 flex-col items-center justify-center overflow-hidden border text-xs font-medium transition-colors ${btnRadiusClass} ${
                  hasCustomUpload
                    ? 'ring-2 ring-amber-400 border-amber-400 text-white'
                    : chipIdle
                }`}
              >
                {hasCustomUpload && theme.bgImage ? (
                  <>
                    <img
                      src={theme.bgImage}
                      alt="Custom upload"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 px-1.5 text-[11px] font-medium text-white">
                      <Upload className="mb-0.5 h-3 w-3" />
                      <span>Custom</span>
                    </div>
                  </>
                ) : (
                  <>
                    <Upload className="mb-0.5 h-3.5 w-3.5" />
                    <span>Upload</span>
                  </>
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {uploadError && (
              <p className="text-xs text-rose-400">{uploadError}</p>
            )}

            {theme.bgImage && (
              <div className="mt-1 flex items-center gap-3 text-xs">
                <label
                  htmlFor="wallpaper-dim-range"
                  className={`shrink-0 ${textMuted}`}
                >
                  Dim
                </label>
                <input
                  id="wallpaper-dim-range"
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.05}
                  value={theme.bgDim}
                  onChange={(e) =>
                    onChangeTheme({
                      ...theme,
                      bgDim: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-400"
                />
                <span className={`w-10 text-right ${monoClass} ${textMuted}`}>
                  {Math.round(theme.bgDim * 100)}%
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
