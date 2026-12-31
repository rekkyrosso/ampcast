import React from 'react';
import visualizerSettings from 'services/visualizer/visualizerSettings';
import useVisualizerSettings from 'hooks/useVisualizerSettings';
import './TransitionSettings.scss';

export interface TransitionSettingsProps {
    providerId: 'ampshader' | 'butterchurn';
}

export default function TransitionSettings({providerId}: TransitionSettingsProps) {
    const transitionDelay = `${providerId}TransitionDelay` as 'ampshaderTransitionDelay';
    const transitionDuration = `${providerId}TransitionDuration` as 'ampshaderTransitionDuration';
    const currentSettings = useVisualizerSettings();
    const currentTransitionDelay = currentSettings[transitionDelay];

    return (
        <fieldset className="transition-settings">
            <legend>Refresh</legend>
            <div className="table-layout">
                <p>
                    <label htmlFor={`${providerId}-transition-delay`}>When:</label>
                    <select
                        id={`${providerId}-transition-delay`}
                        defaultValue={visualizerSettings[transitionDelay]}
                        onChange={(e) =>
                            (visualizerSettings[transitionDelay] = Number(e.target.value))
                        }
                    >
                        <option value="0">Only on track change</option>
                        <option value="30">Every 30 seconds</option>
                        <option value="60">Every 60 seconds</option>
                        <option value="90">Every 90 seconds</option>
                        <option value="120">Every 2 minutes</option>
                        <option value="180">Every 3 minutes</option>
                        <option value="240">Every 4 minutes</option>
                        <option value="300">Every 5 minutes</option>
                    </select>
                </p>
                <p>
                    <label htmlFor={`${providerId}-transition-duration`}>Blend time:</label>
                    <input
                        type="number"
                        id={`${providerId}-transition-duration`}
                        min={0}
                        max={10}
                        step={0.5}
                        disabled={currentTransitionDelay === 0}
                        defaultValue={visualizerSettings[transitionDuration]}
                        onChange={(e) =>
                            (visualizerSettings[transitionDuration] = Number(e.target.value))
                        }
                    />
                </p>
            </div>
        </fieldset>
    );
}
