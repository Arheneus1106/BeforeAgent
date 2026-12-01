const vscode = require('vscode');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { capture, restore, history } = require('./snapshot');

function describe(id) {
  const [stamp, kind] = id.split('_');
  const date = new Date(stamp.replace(/T(\d\d)-(\d\d)-(\d\d)/, 'T$1:$2:$3'));
  return (kind === 'checkpoint' ? 'Checkpoint' : 'Before rollback') + ' · ' + date.toLocaleString();
}

function activate(context) {
  let busy = false;
  async function run(action) {
    if (busy) return vscode.window.showInformationMessage('A checkpoint operation is already running.');
    busy = true;
    try {
      const folders = vscode.workspace.workspaceFolders || [];
      if (folders.length !== 1 || folders[0].uri.scheme !== 'file') throw Error('Open one local project folder to use Before Agent.');
      const root = await fs.realpath(folders[0].uri.fsPath);
      await fs.mkdir(context.globalStorageUri.fsPath, { recursive: true, mode: 0o700 });
      const storage = await fs.realpath(context.globalStorageUri.fsPath);
      const relative = path.relative(root, storage);
      if (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep)) {
        throw Error('Open a narrower project folder so checkpoints can be stored outside it.');
      }
      const store = path.join(storage, createHash('sha256').update(root).digest('hex'));
      let id;
      if (action !== 'save') {
        const ids = await history(store);
        if (action === 'history' && ids.length) {
          const pick = await vscode.window.showQuickPick(ids.map(id => ({ label: describe(id), id })), { title: 'Choose a version to restore' });
          if (!pick) return;
          id = pick.id;
        } else id = ids.find(item => item.includes('_checkpoint_'));
        if (!id) throw Error('Save a checkpoint before starting the agent.');
        const ok = await vscode.window.showWarningMessage('Restore ' + describe(id) + '?', {
          modal: true, detail: 'Stop the agent first. This restores all included project edits since that point, including yours. The current version will be saved in history.'
        }, 'Restore');
        if (ok !== 'Restore') return;
      }
      for (const doc of vscode.workspace.textDocuments) {
        if (doc.isDirty && vscode.workspace.getWorkspaceFolder(doc.uri) && !(await doc.save())) {
          throw Error('Could not save ' + doc.fileName);
        }
      }
      await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: action === 'save' ? 'Saving checkpoint…' : 'Restoring checkpoint…' }, async () => {
        if (action === 'save') await capture(root, store, 'checkpoint');
        else {
          await capture(root, store, 'recovery');
          await restore(root, store, id);
        }
      });
      vscode.window.showInformationMessage(action === 'save' ? 'Checkpoint saved. You can start the agent.' : 'Project restored. The previous version is available in Before Agent history.');
    } catch (e) { vscode.window.showErrorMessage('Before Agent: ' + e.message); }
    finally { busy = false; }
  }
  for (const [action, label, priority] of [['save', '$(bookmark) Checkpoint', 51], ['restore', '$(discard) Roll Back', 50], ['history']]) {
    const command = 'beforeAgent.' + action;
    context.subscriptions.push(vscode.commands.registerCommand(command, () => run(action)));
    if (label && vscode.workspace.workspaceFolders?.length === 1) {
      const button = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, priority);
      button.text = label;
      button.command = command;
      button.tooltip = action === 'save' ? 'Save project before starting an agent' : 'Restore latest manual checkpoint';
      context.subscriptions.push(button);
      button.show();
    }
  }
}
module.exports = { activate };
