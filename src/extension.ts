import * as vscode from "vscode";
import { getCommits, getStats, getUserEmail, isGitRepo, LogOptions } from "./git";
import { buildBrief } from "./summarize";
import * as path from "path";

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand("commitbrief.generate", () => generate("editor")),
    vscode.commands.registerCommand("commitbrief.copyToClipboard", () => generate("clipboard"))
  );
}

export function deactivate() {}

async function generate(target: "editor" | "clipboard"): Promise<void> {
  const folder = await pickWorkspaceFolder();
  if (!folder) return;

  const cwd = folder.uri.fsPath;
  if (!(await isGitRepo(cwd))) {
    vscode.window.showWarningMessage(`CommitBrief: "${folder.name}" is not a git repository.`);
    return;
  }

  const config = vscode.workspace.getConfiguration("commitbrief");
  const days = config.get<number>("days", 7);
  const onlyMine = config.get<boolean>("onlyMine", true);
  const includeStats = config.get<boolean>("includeStats", true);
  const includeMerges = config.get<boolean>("includeMerges", false);

  const opts: LogOptions = { days, includeMerges };
  if (onlyMine) {
    const email = await getUserEmail(cwd);
    if (email) {
      opts.authorEmail = email;
    } else {
      vscode.window.showInformationMessage(
        "CommitBrief: git user.email is not set — including all authors."
      );
    }
  }

  try {
    const brief = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: "CommitBrief: reading git log…" },
      async () => {
        const commits = await getCommits(cwd, opts);
        const stats = includeStats && commits.length > 0 ? await getStats(cwd, opts) : undefined;
        return buildBrief(commits, {
          repoName: path.basename(cwd),
          sinceLabel: days === 1 ? "last 24 hours" : `last ${days} days`,
          stats,
        });
      }
    );

    if (target === "clipboard") {
      await vscode.env.clipboard.writeText(brief);
      vscode.window.showInformationMessage("CommitBrief: status update copied to clipboard.");
    } else {
      const doc = await vscode.workspace.openTextDocument({
        language: "markdown",
        content: brief,
      });
      await vscode.window.showTextDocument(doc, { preview: false });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    vscode.window.showErrorMessage(`CommitBrief failed: ${msg}`);
  }
}

async function pickWorkspaceFolder(): Promise<vscode.WorkspaceFolder | undefined> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    vscode.window.showWarningMessage("CommitBrief: open a folder first.");
    return undefined;
  }
  if (folders.length === 1) return folders[0];
  const pick = await vscode.window.showQuickPick(
    folders.map((f) => ({ label: f.name, description: f.uri.fsPath, folder: f })),
    { placeHolder: "Which repository?" }
  );
  return pick?.folder;
}
