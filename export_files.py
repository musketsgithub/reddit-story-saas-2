#!/usr/bin/env python3
"""
Project Files Exporter
Exports all project files with their relative paths and content to a single text file.
Place this script in your project root and run it.
"""

import os
import fnmatch
from pathlib import Path


def should_ignore_file(filepath, filename):
    """Check if file should be ignored based on common patterns."""

    # Directories to ignore
    ignore_dirs = {
        'node_modules', '.git', '.next', 'dist', 'build', '__pycache__',
        '.vscode', '.idea', 'coverage', '.nyc_output', 'logs', 'tmp',
        'temp', '.cache', '.parcel-cache', '.turbo', '.vercel'
    }

    # File patterns to ignore
    ignore_patterns = [
        '*.log', '*.lock', '*.tmp', '*.cache', '*.min.js', '*.min.css',
        '*.map', '*.pid', '*.seed', '*.pid.lock', '*.tgz', '*.tar.gz',
        '.DS_Store', 'Thumbs.db', '*.pyc', '*.pyo', '*.pyd', '.Python',
        '*.so', '*.egg', '*.egg-info', '.coverage', '.pytest_cache',
        '*.env', '*.env.*', '.env.local', '.env.production', '.env.development'
    ]

    # Check if any parent directory should be ignored
    parts = Path(filepath).parts
    if any(part in ignore_dirs for part in parts):
        return True

    # Check if filename matches ignore patterns
    for pattern in ignore_patterns:
        if fnmatch.fnmatch(filename, pattern):
            return True

    return False


def is_text_file(filepath):
    """Check if file is likely a text file based on extension."""
    text_extensions = {
        '.txt', '.md', '.js', '.jsx', '.ts', '.tsx', '.css', '.scss',
        '.sass', '.less', '.html', '.htm', '.xml', '.json', '.yaml',
        '.yml', '.toml', '.ini', '.cfg', '.conf', '.py', '.rb', '.php',
        '.java', '.c', '.cpp', '.h', '.hpp', '.cs', '.go', '.rs', '.sql',
        '.sh', '.bash', '.zsh', '.fish', '.ps1', '.bat', '.cmd', '.dockerfile',
        '.gitignore', '.gitattributes', '.editorconfig', '.eslintrc',
        '.prettierrc', '.babelrc', '.nvmrc', '.dockerignore'
    }

    # Files without extensions that are usually text
    text_files_no_ext = {
        'README', 'LICENSE', 'CHANGELOG', 'CONTRIBUTING', 'Dockerfile',
        'Makefile', 'Procfile', 'Jenkinsfile', '.gitignore', '.dockerignore'
    }

    filename = os.path.basename(filepath)
    _, ext = os.path.splitext(filename)

    return ext.lower() in text_extensions or filename in text_files_no_ext


def export_project_files(output_filename='project_files_export.txt'):
    """Export all project files to a single text file."""

    root_dir = Path.cwd()
    output_path = root_dir / output_filename

    print(f"Scanning project files in: {root_dir}")
    print(f"Output file: {output_path}")

    files_processed = 0
    files_skipped = 0

    with open(output_path, 'w', encoding='utf-8') as output_file:
        output_file.write(f"PROJECT FILES EXPORT\n")
        output_file.write(f"Root Directory: {root_dir}\n")
        output_file.write(f"{'=' * 80}\n\n")

        # Walk through all files
        for root, dirs, files in os.walk(root_dir):
            # Remove ignored directories from dirs list to prevent walking into them
            dirs[:] = [d for d in dirs if d not in {
                'node_modules', '.git', '.next', 'dist', 'build', '__pycache__',
                '.vscode', '.idea', 'coverage', '.nyc_output', 'logs', 'tmp',
                'temp', '.cache', '.parcel-cache', '.turbo', '.vercel'
            }]

            for filename in files:
                filepath = os.path.join(root, filename)
                relative_path = os.path.relpath(filepath, root_dir)

                # Skip the output file itself
                if filename == output_filename:
                    continue

                # Skip ignored files
                if should_ignore_file(relative_path, filename):
                    files_skipped += 1
                    continue

                # Only process text files
                if not is_text_file(filepath):
                    files_skipped += 1
                    continue

                try:
                    # Write file header
                    output_file.write(f"{'=' * 80}\n")
                    output_file.write(f"FILE: {relative_path}\n")
                    output_file.write(f"{'=' * 80}\n")

                    # Try to read and write file content
                    with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
                        content = f.read()
                        output_file.write(content)
                        if not content.endswith('\n'):
                            output_file.write('\n')

                    output_file.write(f"\n{'=' * 80}\n\n")
                    files_processed += 1

                    print(f"✓ Processed: {relative_path}")

                except Exception as e:
                    print(f"✗ Error reading {relative_path}: {e}")
                    files_skipped += 1

    print(f"\nExport completed!")
    print(f"Files processed: {files_processed}")
    print(f"Files skipped: {files_skipped}")
    print(f"Output saved to: {output_path}")
    print(f"\nYou can now copy the contents of '{output_filename}' and share it.")


if __name__ == "__main__":
    export_project_files()