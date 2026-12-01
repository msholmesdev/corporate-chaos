//! Display names: the rule the module enforces and the browser checks before it asks.

use std::fmt;

/// The fewest and the most characters a name has.
pub const MIN: usize = 2;
pub const MAX: usize = 20;

/// Why a name is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Problem {
    TooShort,
    TooLong,
    /// It has a character that doesn't print, such as a bell.
    Unprintable,
}

impl fmt::Display for Problem {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Problem::TooShort => write!(f, "A name has at least {MIN} characters"),
            Problem::TooLong => write!(f, "A name has at most {MAX} characters"),
            Problem::Unprintable => write!(f, "A name has only characters that print"),
        }
    }
}

/// The name as stored: trimmed, each run of whitespace one space.
pub fn clean(raw: &str) -> Result<String, Problem> {
    let name = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    if name.chars().any(char::is_control) {
        return Err(Problem::Unprintable);
    }
    match name.chars().count() {
        n if n < MIN => Err(Problem::TooShort),
        n if n > MAX => Err(Problem::TooLong),
        _ => Ok(name),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_and_joins_whitespace() {
        assert_eq!(clean("  Pat \t  from\nAccounts "), Ok("Pat from Accounts".to_string()));
    }

    #[test]
    fn counts_characters_not_bytes() {
        assert_eq!(clean("Zoë"), Ok("Zoë".to_string()));
        assert_eq!(clean("é"), Err(Problem::TooShort));
        assert_eq!(clean(&"é".repeat(MAX)), Ok("é".repeat(MAX)));
        assert_eq!(clean(&"é".repeat(MAX + 1)), Err(Problem::TooLong));
    }

    #[test]
    fn refuses_empty_and_unprintable() {
        assert_eq!(clean("   "), Err(Problem::TooShort));
        assert_eq!(clean("Pat\u{7}"), Err(Problem::Unprintable));
    }

    #[test]
    fn says_why() {
        assert_eq!(Problem::TooLong.to_string(), "A name has at most 20 characters");
    }
}
