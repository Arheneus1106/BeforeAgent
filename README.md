# RIU

RIU is a Visual Studio Code extension for saving a local checkpoint before an AI edit and restoring the project afterward.

## Install

1. Download `RIU-fixed.vsix`.
2. In VS Code, open the Extensions view.
3. Open the **...** menu and choose **Install from VSIX...**.
4. Select the VSIX file.

You can also install it from a terminal with:

```sh
code --install-extension RIU-fixed.vsix
```

## Use

Open a trusted local project folder in desktop VS Code. Use the **Checkpoint** status bar action before submitting an AI prompt, then use **Roll Back** to restore the most recent checkpoint. To restore an older checkpoint, run **Before Agent: Restore from History** from the Command Palette.

Checkpoints are stored locally in VS Code's global extension storage. They include uncommitted and untracked files, including `.env` and ignored files. The extension excludes `.git`, `node_modules`, `.venv`, and `__pycache__` directories, as well as symbolic links and special files. Checkpoints accumulate until manually removed.

## Package

This repository contains the packaged extension: `RIU-fixed.vsix`.
# roll_it_up
