import React, { useState } from 'react';
import { Type, Eye, RotateCcw } from 'lucide-react';

interface TextStylingCustomizerProps {
  onSave: (textStylingData: any) => void; // Define a more specific type later
}

interface TextStylingSettings {
  textColor: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  textAlign?: string; // Add textAlign to the interface
  hasBackground: boolean;
  backgroundColor?: string; // Make optional as not always present
  backgroundOpacity?: number; // Make optional
  hasShadow: boolean;
}

interface TextStylingPreset {
  name: string;
  settings: TextStylingSettings;
}

// Define type for text alignment
type TextAlignment = 'left' | 'center' | 'right';

export default function TextStylingCustomizer({ onSave }: TextStylingCustomizerProps) {
  // Basic text settings
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontSize, setFontSize] = useState(24);
  const [fontWeight, setFontWeight] = useState('600');
  const [textAlign, setTextAlign] = useState<TextAlignment>('center'); // Use TextAlignment type

  // Background
  const [hasBackground, setHasBackground] = useState(true);
  const [backgroundColor, setBackgroundColor] = useState('#000000');
  const [backgroundOpacity, setBackgroundOpacity] = useState(80);

  // Shadow
  const [hasShadow, setHasShadow] = useState(true);

  // Preview
  const [previewText, setPreviewText] = useState('This is how your story text will look in the video.');
  const [previewBgColor, setPreviewBgColor] = useState('#1F2937');

  const fontOptions = [
    'Inter', 'Arial', 'Helvetica', 'Times New Roman', 'Georgia',
    'Verdana', 'Impact', 'Comic Sans MS', 'Courier New'
  ];

  const fontWeightOptions = [
    { value: '400', label: 'Regular' },
    { value: '500', label: 'Medium' },
    { value: '600', label: 'Semi Bold' },
    { value: '700', label: 'Bold' },
    { value: '800', label: 'Extra Bold' }
  ];

  const alignmentOptions: { value: TextAlignment; label: string }[] = [
    { value: 'left', label: 'Left' },
    { value: 'center', label: 'Center' },
    { value: 'right', label: 'Right' }
  ];

  const presets: TextStylingPreset[] = [
    {
      name: 'Classic White',
      settings: {
        textColor: '#FFFFFF',
        fontFamily: 'Arial',
        fontSize: 24,
        fontWeight: '600',
        hasBackground: true,
        backgroundColor: '#000000',
        backgroundOpacity: 70,
        hasShadow: true
      }
    },
    {
      name: 'Bold Yellow',
      settings: {
        textColor: '#FFFF00',
        fontFamily: 'Impact',
        fontSize: 28,
        fontWeight: '700',
        hasBackground: true,
        backgroundColor: '#000000',
        backgroundOpacity: 80,
        hasShadow: true
      }
    },
    {
      name: 'Clean Modern',
      settings: {
        textColor: '#2C3E50',
        fontFamily: 'Inter',
        fontSize: 22,
        fontWeight: '500',
        hasBackground: true,
        backgroundColor: '#FFFFFF',
        backgroundOpacity: 90,
        hasShadow: false
      }
    },
    {
      name: 'No Background',
      settings: {
        textColor: '#FFFFFF',
        fontFamily: 'Arial',
        fontSize: 26,
        fontWeight: '600',
        hasBackground: false,
        hasShadow: true
      }
    }
  ];

  const applyPreset = (preset: TextStylingPreset) => {
    setTextColor(preset.settings.textColor);
    setFontFamily(preset.settings.fontFamily);
    setFontSize(preset.settings.fontSize);
    setFontWeight(preset.settings.fontWeight);
    setHasBackground(preset.settings.hasBackground);
    setBackgroundColor(preset.settings.backgroundColor || '#000000');
    setBackgroundOpacity(preset.settings.backgroundOpacity || 80);
    setHasShadow(preset.settings.hasShadow);
    if (preset.settings.textAlign) {
      setTextAlign(preset.settings.textAlign as TextAlignment);
    }
  };

  const resetToDefaults = () => {
    setTextColor('#FFFFFF');
    setFontFamily('Inter');
    setFontSize(24);
    setFontWeight('600');
    setTextAlign('center');
    setHasBackground(true);
    setBackgroundColor('#000000');
    setBackgroundOpacity(80);
    setHasShadow(true);
    setPreviewBgColor('#1F2937');
  };

  const getTextStyle = () => ({
    color: textColor,
    fontFamily: fontFamily,
    fontSize: `${fontSize}px`,
    fontWeight: fontWeight,
    textAlign: textAlign, // This will now be of type TextAlignment
    textShadow: hasShadow ? '2px 2px 4px rgba(0, 0, 0, 0.8)' : 'none',
    padding: hasBackground ? '16px 24px' : '0',
    backgroundColor: hasBackground ?
      `rgba(${parseInt(backgroundColor.slice(1, 3), 16)}, ${parseInt(backgroundColor.slice(3, 5), 16)}, ${parseInt(backgroundColor.slice(5, 7), 16)}, ${backgroundOpacity / 100})` :
      'transparent',
    borderRadius: hasBackground ? '8px' : '0',
    maxWidth: '600px',
    margin: '0 auto',
    lineHeight: 1.4
  });

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Text Styling</h2>
        <p className="text-gray-600">Customize how your story text appears in the video</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Controls Panel */}
        <div className="space-y-6">

          {/* Basic Settings */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Type className="w-5 h-5" />
              Text Settings
            </h3>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Font</label>
                  <select
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {fontOptions.map(font => (
                      <option key={font} value={font}>
                        {font}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Weight</label>
                  <select
                    value={fontWeight}
                    onChange={(e) => setFontWeight(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {fontWeightOptions.map(weight => (
                      <option key={weight.value} value={weight.value}>
                        {weight.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Size: {fontSize}px
                  </label>
                  <input
                    type="range"
                    min="16"
                    max="48"
                    value={fontSize}
                    onChange={(e) => setFontSize(parseInt(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Alignment</label>
                  <select
                    value={textAlign}
                    onChange={(e) => setTextAlign(e.target.value as TextAlignment)}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {alignmentOptions.map(align => (
                      <option key={align.value} value={align.value}>
                        {align.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Text Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-12 h-8 border border-gray-300 rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="flex-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Background & Effects */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4">Background & Effects</h3>

            <div className="space-y-4">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="hasBackground"
                  checked={hasBackground}
                  onChange={(e) => setHasBackground(e.target.checked)}
                  className="mr-2"
                />
                <label htmlFor="hasBackground" className="text-sm font-medium text-gray-700">
                  Show Background
                </label>
              </div>

              {hasBackground && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Background Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={backgroundColor}
                        onChange={(e) => setBackgroundColor(e.target.value)}
                        className="w-12 h-8 border border-gray-300 rounded cursor-pointer"
                      />
                      <input
                        type="text"
                        value={backgroundColor}
                        onChange={(e) => setBackgroundColor(e.target.value)}
                        className="flex-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Opacity: {backgroundOpacity}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={backgroundOpacity}
                      onChange={(e) => setBackgroundOpacity(parseInt(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="hasShadow"
                  checked={hasShadow}
                  onChange={(e) => setHasShadow(e.target.checked)}
                  className="mr-2"
                />
                <label htmlFor="hasShadow" className="text-sm font-medium text-gray-700">
                  Text Shadow
                </label>
              </div>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4">Quick Presets</h3>
            <div className="grid grid-cols-2 gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => applyPreset(preset)}
                  className="p-3 text-left bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <div className="font-medium text-sm">{preset.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Eye className="w-5 h-5" />
              Preview
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Preview Text</label>
                <textarea
                  value={previewText}
                  onChange={(e) => setPreviewText(e.target.value)}
                  rows={2}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Preview Background</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={previewBgColor}
                    onChange={(e) => setPreviewBgColor(e.target.value)}
                    className="w-12 h-8 border border-gray-300 rounded cursor-pointer"
                  />
                  <button
                    onClick={() => setPreviewBgColor('#FFFFFF')}
                    className="px-3 py-1 bg-white border border-gray-300 rounded text-xs hover:bg-gray-50"
                  >
                    White
                  </button>
                  <button
                    onClick={() => setPreviewBgColor('#1F2937')}
                    className="px-3 py-1 bg-gray-800 text-white rounded text-xs hover:bg-gray-700"
                  >
                    Dark
                  </button>
                </div>
              </div>

              {/* Preview */}
              <div
                className="p-6 rounded-lg min-h-32 flex items-center justify-center transition-colors"
                style={{ backgroundColor: previewBgColor }}
              >
                <div style={getTextStyle()}>
                  {previewText}
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="space-y-3">
              <button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors">
                Save Text Style
              </button>
              <button
                onClick={resetToDefaults}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}