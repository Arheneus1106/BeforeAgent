# BeforeAgent

BeforeAgent is a Visual Studio Code extension for saving a local checkpoint before an AI edit and restoring the project afterward.

## Install

1. Download `BeforeAgent.vsix`.
2. In VS Code, open the Extensions view.
3. Open the **...** menu and choose **Install from VSIX...**.
4. Select the VSIX file.

You can also install it from a terminal with:

```sh
code --install-extension BeforeAgent.vsix
```

If you installed an earlier version under the previous name, disable it before enabling BeforeAgent so only one extension registers the checkpoint commands. To reuse its checkpoint history, copy the project folders from its VS Code `globalStorage` directory into the sibling `vidursharma.beforeagent` directory in the same profile.

## Use

Open a trusted local project folder in desktop VS Code. Use the **Checkpoint** status bar action before submitting an AI prompt, then use **Roll Back** to restore the most recent checkpoint. To restore an older checkpoint, run **BeforeAgent: Restore from History** from the Command Palette.

Checkpoints are stored locally in VS Code's global extension storage. They include uncommitted and untracked files, including `.env` and ignored files. The extension excludes `.git`, `node_modules`, `.venv`, and `__pycache__` directories, as well as symbolic links and special files. Checkpoints accumulate until manually removed.

## Package

From the repository root, rebuild `BeforeAgent.vsix` after editing the source.

```sh
(cd BeforeAgent-source/extension && npx --yes @vscode/vsce package --allow-missing-repository --skip-license --out ../../BeforeAgent.vsix)
```
