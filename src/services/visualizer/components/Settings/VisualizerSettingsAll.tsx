import React, {useId, useMemo} from 'react';
import visualizerSettings from 'services/visualizer/visualizerSettings';

export default function VisualizerSettingsAll() {
    const id = useId();
    const originalSettings = useMemo(() => ({...visualizerSettings}), []);

    return (
        <>
            <fieldset>
                <legend>Options</legend>
                <div className="table-layout">
                    <p>
                        <label htmlFor={`${id}-fallback-provider`}>Fallback:</label>
                        <select
                            id={`${id}-fallback-provider`}
                            defaultValue={originalSettings.fallbackProvider}
                            onChange={(e) =>
                                (visualizerSettings.fallbackProvider = e.target.value as any)
                            }
                        >
                            <option value="none">(none)</option>
                            <option value="coverart">Cover Art</option>
                        </select>
                    </p>
                    <p>
                        <label htmlFor={`${id}-info-interval`}>Overlay track info:</label>
                        <select
                            id={`${id}-info-interval`}
                            defaultValue={visualizerSettings.trackInfoInterval}
                            onChange={(e) =>
                                (visualizerSettings.trackInfoInterval = Number(e.target.value))
                            }
                        >
                            <option value="0">Never</option>
                            <option value="30">Every 30 seconds</option>
                            <option value="60">Every 60 seconds</option>
                            <option value="90">Every 90 seconds</option>
                        </select>
                    </p>
                </div>
            </fieldset>
            <fieldset>
                <legend>Fullscreen</legend>
                <p>
                    <input
                        type="checkbox"
                        id={`${id}-fullscreen-progress`}
                        defaultChecked={visualizerSettings.fullscreenProgress}
                        onChange={(e) => (visualizerSettings.fullscreenProgress = e.target.checked)}
                    />
                    <label htmlFor={`${id}-fullscreen-progress`}>Always show progress bar</label>
                </p>
            </fieldset>
        </>
    );
}
