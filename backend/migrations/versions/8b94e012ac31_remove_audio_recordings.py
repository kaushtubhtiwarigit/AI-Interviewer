"""Remove stored audio and retain text-only interview evidence.

Upgrading permanently removes legacy database microphone recordings.
Downgrading can recreate the table but cannot recover deleted recordings.
"""

from alembic import op
import sqlalchemy as sa

revision = "8b94e012ac31"
down_revision = "5e13592700f8"
branch_labels = None
depends_on = None


def upgrade():
    op.drop_table("audio_segments")
    op.alter_column(
        "turns",
        "audio_start",
        new_column_name="elapsed_seconds",
        existing_type=sa.Double(),
    )


def downgrade():
    op.alter_column(
        "turns",
        "elapsed_seconds",
        new_column_name="audio_start",
        existing_type=sa.Double(),
    )
    op.create_table(
        "audio_segments",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "interview_id",
            sa.String(36),
            sa.ForeignKey("interviews.id"),
            nullable=False,
        ),
        sa.Column("sequence", sa.Integer(), nullable=False),
        sa.Column("pcm", sa.LargeBinary(), nullable=False),
        sa.UniqueConstraint("interview_id", "sequence"),
    )
    op.create_index(
        "ix_audio_segments_interview_id", "audio_segments", ["interview_id"]
    )
